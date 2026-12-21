-- Migration 003: Row Level Security Policies, Grants, and Secure RPC Functions
-- MicroSave — Digital Micro-Savings and Financial Literacy Coach
--
-- Security model:
--   - All public tables have RLS enabled and policies restricted to `TO authenticated`
--     using `(select auth.uid())` so auth.uid() is evaluated once per statement.
--   - Direct INSERT/UPDATE/DELETE grants on `savings_goals`, `savings_contributions`,
--     `literacy_modules`, and `financial_literacy_progress` are revoked from `anon`
--     and `authenticated`.
--   - State-changing operations run through tightly scoped `SECURITY DEFINER` RPCs
--     with `SET search_path = ''`, explicit `auth.uid()` checks, row locking
--     (`FOR UPDATE`), and strict per-function `EXECUTE` grants.
--   - Ownership assumption: these functions must be created by a privileged
--     migration role (typically `postgres` in Supabase) that owns the tables and
--     can read `auth.users` for the goal-delete guard trigger. Because
--     `SECURITY DEFINER` bypasses RLS during execution, the explicit `auth.uid()`
--     checks and `user_id = v_user_id` filters inside every function enforce
--     per-user isolation.
--   - `record_quiz_attempt` is granted ONLY to `service_role` and must be called from
--     a server-only Next.js Server Action using `SUPABASE_SECRET_KEY` after verifying
--     the caller session (`getCurrentUser()`) and grading the quiz on the server.

-- ---------------------------------------------------------------------------
-- 1. Enable Row Level Security
-- ---------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.literacy_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_literacy_progress ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 2. Table and View Privileges (Least Privilege)
-- ---------------------------------------------------------------------------

REVOKE ALL ON TABLE public.profiles FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.savings_goals FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.savings_contributions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.savings_goals_with_progress FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.literacy_modules FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.financial_literacy_progress FROM PUBLIC, anon, authenticated;

-- Profiles: users may read their own row and update only editable preference columns.
GRANT SELECT, UPDATE (
  display_name,
  preferred_currency,
  preferred_language,
  monthly_savings_target,
  onboarding_completed_at
) ON TABLE public.profiles TO authenticated;

-- Goals, contributions, derived view, catalog, and literacy progress: read-only
-- directly; all writes go through validated RPC functions below.
GRANT SELECT ON TABLE public.savings_goals TO authenticated;
GRANT SELECT ON TABLE public.savings_contributions TO authenticated;
GRANT SELECT ON TABLE public.savings_goals_with_progress TO authenticated;
GRANT SELECT ON TABLE public.literacy_modules TO authenticated;
GRANT SELECT ON TABLE public.financial_literacy_progress TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Row Level Security Policies
-- ---------------------------------------------------------------------------

-- profiles
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = (select auth.uid()));

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()));

-- savings_goals
DROP POLICY IF EXISTS savings_goals_select_own ON public.savings_goals;
CREATE POLICY savings_goals_select_own
  ON public.savings_goals
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

-- savings_contributions
DROP POLICY IF EXISTS savings_contributions_select_own ON public.savings_contributions;
CREATE POLICY savings_contributions_select_own
  ON public.savings_contributions
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

-- literacy_modules (published catalog visible to signed-in users)
DROP POLICY IF EXISTS literacy_modules_select_published ON public.literacy_modules;
CREATE POLICY literacy_modules_select_published
  ON public.literacy_modules
  FOR SELECT
  TO authenticated
  USING (is_published = true);

-- financial_literacy_progress
DROP POLICY IF EXISTS financial_literacy_progress_select_own ON public.financial_literacy_progress;
CREATE POLICY financial_literacy_progress_select_own
  ON public.financial_literacy_progress
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 4. Savings Goal RPC Functions
-- ---------------------------------------------------------------------------

-- Create a new savings goal.
-- Note: `p_target_date` is optional and intentionally NOT restricted against
-- database UTC CURRENT_DATE; validate new dates against the user's local date
-- in the Next.js Server Action / Zod schema.
CREATE OR REPLACE FUNCTION public.create_savings_goal(
  p_name text,
  p_target_amount numeric,
  p_currency_code text DEFAULT 'INR',
  p_target_date date DEFAULT NULL,
  p_category text DEFAULT 'other',
  p_description text DEFAULT NULL
)
RETURNS public.savings_goals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_name text := pg_catalog.btrim(p_name);
  v_currency_code text := pg_catalog.upper(pg_catalog.btrim(p_currency_code));
  v_category text := pg_catalog.lower(pg_catalog.btrim(p_category));
  v_description text := NULLIF(pg_catalog.btrim(p_description), '');
  v_goal public.savings_goals;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF v_name IS NULL OR pg_catalog.char_length(v_name) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Goal name must be between 1 and 100 characters.' USING ERRCODE = '22023';
  END IF;

  IF p_target_amount IS NULL
     OR NOT (p_target_amount > 0 AND p_target_amount <= 10000000.00)
     OR p_target_amount <> pg_catalog.round(p_target_amount, 2) THEN
    RAISE EXCEPTION 'Target amount must be a positive amount up to 10,000,000.00 with at most 2 decimal places.'
      USING ERRCODE = '22023';
  END IF;

  IF v_currency_code IS NULL OR v_currency_code !~ '^[A-Z]{3}$' THEN
    RAISE EXCEPTION 'Currency code must be a valid 3-letter uppercase code.' USING ERRCODE = '22023';
  END IF;

  IF v_category IS NULL
     OR v_category NOT IN ('emergency', 'education', 'healthcare', 'housing', 'livelihood', 'household', 'other') THEN
    RAISE EXCEPTION 'Invalid goal category.' USING ERRCODE = '22023';
  END IF;

  IF v_description IS NOT NULL AND pg_catalog.char_length(v_description) > 500 THEN
    RAISE EXCEPTION 'Goal description must be 500 characters or fewer.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.savings_goals (
    user_id,
    name,
    description,
    category,
    target_amount,
    currency_code,
    target_date,
    status,
    completed_at
  )
  VALUES (
    v_user_id,
    v_name,
    v_description,
    v_category,
    p_target_amount::numeric(12,2),
    v_currency_code,
    p_target_date,
    'active',
    NULL
  )
  RETURNING * INTO v_goal;

  RETURN v_goal;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_savings_goal(text, numeric, text, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_savings_goal(text, numeric, text, date, text, text) TO authenticated;

-- Update an existing non-archived savings goal and automatically re-evaluate completion.
CREATE OR REPLACE FUNCTION public.update_savings_goal(
  p_goal_id uuid,
  p_name text,
  p_target_amount numeric,
  p_currency_code text,
  p_target_date date DEFAULT NULL,
  p_category text DEFAULT 'other',
  p_description text DEFAULT NULL
)
RETURNS public.savings_goals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_goal public.savings_goals;
  v_name text := pg_catalog.btrim(p_name);
  v_currency_code text := pg_catalog.upper(pg_catalog.btrim(p_currency_code));
  v_category text := pg_catalog.lower(pg_catalog.btrim(p_category));
  v_description text := NULLIF(pg_catalog.btrim(p_description), '');
  v_total numeric;
  v_new_status text;
  v_new_completed_at timestamptz;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_goal
  FROM public.savings_goals
  WHERE id = p_goal_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Savings goal not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_goal.status = 'archived' THEN
    RAISE EXCEPTION 'Unarchive this goal before editing it.' USING ERRCODE = '22023';
  END IF;

  IF v_name IS NULL OR pg_catalog.char_length(v_name) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Goal name must be between 1 and 100 characters.' USING ERRCODE = '22023';
  END IF;

  IF p_target_amount IS NULL
     OR NOT (p_target_amount > 0 AND p_target_amount <= 10000000.00)
     OR p_target_amount <> pg_catalog.round(p_target_amount, 2) THEN
    RAISE EXCEPTION 'Target amount must be a positive amount up to 10,000,000.00 with at most 2 decimal places.'
      USING ERRCODE = '22023';
  END IF;

  IF v_currency_code IS NULL OR v_currency_code !~ '^[A-Z]{3}$' THEN
    RAISE EXCEPTION 'Currency code must be a valid 3-letter uppercase code.' USING ERRCODE = '22023';
  END IF;

  IF v_currency_code IS DISTINCT FROM v_goal.currency_code
     AND EXISTS (
       SELECT 1
       FROM public.savings_contributions AS c
       WHERE c.goal_id = v_goal.id
         AND c.user_id = v_user_id
     ) THEN
    RAISE EXCEPTION 'Currency cannot be changed once contributions exist for this goal.'
      USING ERRCODE = '22023';
  END IF;

  IF v_category IS NULL
     OR v_category NOT IN ('emergency', 'education', 'healthcare', 'housing', 'livelihood', 'household', 'other') THEN
    RAISE EXCEPTION 'Invalid goal category.' USING ERRCODE = '22023';
  END IF;

  IF v_description IS NOT NULL AND pg_catalog.char_length(v_description) > 500 THEN
    RAISE EXCEPTION 'Goal description must be 500 characters or fewer.' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(SUM(c.amount), 0)
  INTO v_total
  FROM public.savings_contributions AS c
  WHERE c.goal_id = v_goal.id
    AND c.user_id = v_user_id;

  IF v_total >= p_target_amount THEN
    v_new_status := 'completed';
    v_new_completed_at := COALESCE(v_goal.completed_at, pg_catalog.now());
  ELSIF v_goal.status = 'completed' THEN
    v_new_status := 'active';
    v_new_completed_at := NULL;
  ELSE
    v_new_status := v_goal.status;
    v_new_completed_at := v_goal.completed_at;
  END IF;

  UPDATE public.savings_goals
  SET name = v_name,
      description = v_description,
      category = v_category,
      target_amount = p_target_amount::numeric(12,2),
      currency_code = v_currency_code,
      target_date = p_target_date,
      status = v_new_status,
      completed_at = v_new_completed_at
  WHERE id = v_goal.id
    AND user_id = v_user_id
  RETURNING * INTO v_goal;

  RETURN v_goal;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.update_savings_goal(uuid, text, numeric, text, date, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_savings_goal(uuid, text, numeric, text, date, text, text) TO authenticated;

-- Pause, resume/unarchive, or archive a goal. Direct manual completion is disallowed.
CREATE OR REPLACE FUNCTION public.set_savings_goal_status(
  p_goal_id uuid,
  p_status text
)
RETURNS public.savings_goals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_status text := pg_catalog.lower(pg_catalog.btrim(p_status));
  v_goal public.savings_goals;
  v_total numeric;
  v_new_status text;
  v_new_completed_at timestamptz;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF v_status IS NULL OR v_status NOT IN ('active', 'paused', 'archived') THEN
    RAISE EXCEPTION 'Status must be active, paused, or archived. Completed status is managed automatically.'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_goal
  FROM public.savings_goals
  WHERE id = p_goal_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Savings goal not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(SUM(c.amount), 0)
  INTO v_total
  FROM public.savings_contributions AS c
  WHERE c.goal_id = v_goal.id
    AND c.user_id = v_user_id;

  IF v_status = 'archived' THEN
    v_new_status := 'archived';
    v_new_completed_at := NULL;
  ELSIF v_status = 'paused' THEN
    IF v_goal.status = 'archived' THEN
      RAISE EXCEPTION 'Unarchive this goal before pausing it.' USING ERRCODE = '22023';
    END IF;
    IF v_goal.status = 'completed' THEN
      RAISE EXCEPTION 'Completed goals cannot be paused.' USING ERRCODE = '22023';
    END IF;
    v_new_status := 'paused';
    v_new_completed_at := NULL;
  ELSE
    -- v_status = 'active' (resume paused goal or unarchive archived goal)
    IF v_total >= v_goal.target_amount THEN
      v_new_status := 'completed';
      v_new_completed_at := COALESCE(v_goal.completed_at, pg_catalog.now());
    ELSE
      v_new_status := 'active';
      v_new_completed_at := NULL;
    END IF;
  END IF;

  UPDATE public.savings_goals
  SET status = v_new_status,
      completed_at = v_new_completed_at
  WHERE id = v_goal.id
    AND user_id = v_user_id
  RETURNING * INTO v_goal;

  RETURN v_goal;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_savings_goal_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_savings_goal_status(uuid, text) TO authenticated;

-- Remove a goal: archive if it has contributions, hard-delete only if it has none.
CREATE OR REPLACE FUNCTION public.remove_savings_goal(
  p_goal_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_goal public.savings_goals;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  SELECT *
  INTO v_goal
  FROM public.savings_goals
  WHERE id = p_goal_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Savings goal not found.' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.savings_contributions AS c
    WHERE c.goal_id = v_goal.id
      AND c.user_id = v_user_id
  ) THEN
    UPDATE public.savings_goals
    SET status = 'archived',
        completed_at = NULL
    WHERE id = v_goal.id
      AND user_id = v_user_id;

    RETURN pg_catalog.jsonb_build_object(
      'goal_id', v_goal.id,
      'outcome', 'archived'
    );
  END IF;

  DELETE FROM public.savings_goals
  WHERE id = v_goal.id
    AND user_id = v_user_id;

  RETURN pg_catalog.jsonb_build_object(
    'goal_id', v_goal.id,
    'outcome', 'deleted'
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.remove_savings_goal(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.remove_savings_goal(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. Savings Contribution RPC Functions (Immutable: delete and re-add only)
-- ---------------------------------------------------------------------------

-- Record a new contribution on an active or completed goal.
-- Automatically marks an active goal completed once total >= target_amount.
CREATE OR REPLACE FUNCTION public.record_savings_contribution(
  p_goal_id uuid,
  p_amount numeric,
  p_contribution_date date DEFAULT CURRENT_DATE,
  p_note text DEFAULT NULL
)
RETURNS public.savings_contributions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_goal public.savings_goals;
  v_note text := NULLIF(pg_catalog.btrim(p_note), '');
  v_contribution public.savings_contributions;
  v_total numeric;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF p_amount IS NULL
     OR NOT (p_amount > 0 AND p_amount <= 10000000.00)
     OR p_amount <> pg_catalog.round(p_amount, 2) THEN
    RAISE EXCEPTION 'Contribution amount must be a positive amount up to 10,000,000.00 with at most 2 decimal places.'
      USING ERRCODE = '22023';
  END IF;

  IF p_contribution_date IS NULL THEN
    RAISE EXCEPTION 'Contribution date is required.' USING ERRCODE = '22023';
  END IF;

  IF v_note IS NOT NULL AND pg_catalog.char_length(v_note) > 300 THEN
    RAISE EXCEPTION 'Note must be 300 characters or fewer.' USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_goal
  FROM public.savings_goals
  WHERE id = p_goal_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Savings goal not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_goal.status NOT IN ('active', 'completed') THEN
    RAISE EXCEPTION 'Contributions can only be added to active or completed goals.'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.savings_contributions (
    goal_id,
    user_id,
    amount,
    contribution_date,
    note
  )
  VALUES (
    v_goal.id,
    v_user_id,
    p_amount::numeric(12,2),
    p_contribution_date,
    v_note
  )
  RETURNING * INTO v_contribution;

  SELECT COALESCE(SUM(c.amount), 0)
  INTO v_total
  FROM public.savings_contributions AS c
  WHERE c.goal_id = v_goal.id
    AND c.user_id = v_user_id;

  IF v_goal.status = 'active' AND v_total >= v_goal.target_amount THEN
    UPDATE public.savings_goals
    SET status = 'completed',
        completed_at = pg_catalog.now()
    WHERE id = v_goal.id
      AND user_id = v_user_id;
  END IF;

  RETURN v_contribution;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_savings_contribution(uuid, numeric, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_savings_contribution(uuid, numeric, date, text) TO authenticated;

-- Delete a contribution from a non-archived goal and reopen the goal as active
-- if it was completed and total contributions drop below target_amount.
-- Canonical lock order across all contribution operations: `savings_goals` first,
-- then `savings_contributions`, preventing deadlocks and status race conditions.
CREATE OR REPLACE FUNCTION public.delete_savings_contribution(
  p_contribution_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_goal_id uuid;
  v_goal public.savings_goals;
  v_locked_contribution_id uuid;
  v_total numeric;
  v_final_status text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  -- Unlocked lookup of immutable `goal_id` only so we can acquire locks in
  -- canonical parent-then-child order (`savings_goals` -> `savings_contributions`).
  SELECT c.goal_id
  INTO v_goal_id
  FROM public.savings_contributions AS c
  WHERE c.id = p_contribution_id
    AND c.user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contribution not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT *
  INTO v_goal
  FROM public.savings_goals
  WHERE id = v_goal_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Savings goal not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_goal.status = 'archived' THEN
    RAISE EXCEPTION 'Unarchive this goal before deleting its contributions.'
      USING ERRCODE = '22023';
  END IF;

  -- Re-fetch and lock the contribution row under the held goal lock.
  SELECT c.id
  INTO v_locked_contribution_id
  FROM public.savings_contributions AS c
  WHERE c.id = p_contribution_id
    AND c.goal_id = v_goal.id
    AND c.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contribution not found.' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.savings_contributions
  WHERE id = v_locked_contribution_id
    AND goal_id = v_goal.id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Contribution not found.' USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(SUM(c.amount), 0)
  INTO v_total
  FROM public.savings_contributions AS c
  WHERE c.goal_id = v_goal.id
    AND c.user_id = v_user_id;

  v_final_status := v_goal.status;

  IF v_goal.status = 'completed' AND v_total < v_goal.target_amount THEN
    UPDATE public.savings_goals
    SET status = 'active',
        completed_at = NULL
    WHERE id = v_goal.id
      AND user_id = v_user_id;

    v_final_status := 'active';
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'deleted_id', v_locked_contribution_id,
    'goal_id', v_goal.id,
    'goal_status', v_final_status,
    'saved_amount', v_total::numeric(14,2)
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_savings_contribution(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_savings_contribution(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. Financial Literacy RPC Functions
-- ---------------------------------------------------------------------------

-- Idempotently mark a published module as in_progress without downgrading completed.
CREATE OR REPLACE FUNCTION public.start_literacy_module(
  p_module_id text
)
RETURNS public.financial_literacy_progress
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_progress public.financial_literacy_progress;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.literacy_modules AS m
    WHERE m.id = p_module_id
      AND m.is_published = true
  ) THEN
    RAISE EXCEPTION 'Financial literacy module not found.' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.financial_literacy_progress (
    user_id,
    module_id,
    status,
    started_at
  )
  VALUES (
    v_user_id,
    p_module_id,
    'in_progress',
    pg_catalog.now()
  )
  ON CONFLICT (user_id, module_id) DO UPDATE
  SET status = CASE
        WHEN public.financial_literacy_progress.status = 'completed' THEN 'completed'
        ELSE 'in_progress'
      END,
      started_at = COALESCE(public.financial_literacy_progress.started_at, pg_catalog.now())
  RETURNING * INTO v_progress;

  RETURN v_progress;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.start_literacy_module(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_literacy_module(text) TO authenticated;

-- Server-only RPC for persisting a server-graded quiz score.
-- NEVER grant EXECUTE to `anon` or `authenticated`. Call exclusively from a
-- server-only Next.js Server Action using `SUPABASE_SECRET_KEY` (`service_role`).
-- The Server Action MUST derive `p_user_id` from the verified Auth session
-- (`getCurrentUser()` -> `supabase.auth.getUser()`), never from client input.
-- `p_attempt_id` deduplicates immediate retries / double-submits atomically
-- without adding a separate attempt-history table.
CREATE OR REPLACE FUNCTION public.record_quiz_attempt(
  p_user_id uuid,
  p_module_id text,
  p_score smallint,
  p_attempt_id uuid
)
RETURNS public.financial_literacy_progress
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_passing_score smallint;
  v_passed boolean;
  v_progress public.financial_literacy_progress;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'User ID is required.' USING ERRCODE = '22023';
  END IF;

  IF p_score IS NULL OR p_score NOT BETWEEN 0 AND 100 THEN
    RAISE EXCEPTION 'Quiz score must be between 0 and 100.' USING ERRCODE = '22023';
  END IF;

  IF p_attempt_id IS NULL THEN
    RAISE EXCEPTION 'Attempt ID is required.' USING ERRCODE = '22023';
  END IF;

  SELECT m.passing_score
  INTO v_passing_score
  FROM public.literacy_modules AS m
  WHERE m.id = p_module_id
    AND m.is_published = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Financial literacy module not found.' USING ERRCODE = 'P0002';
  END IF;

  v_passed := (p_score >= v_passing_score);

  INSERT INTO public.financial_literacy_progress (
    user_id,
    module_id,
    status,
    last_quiz_score,
    best_quiz_score,
    attempts_count,
    started_at,
    last_attempted_at,
    last_attempt_id,
    completed_at
  )
  VALUES (
    p_user_id,
    p_module_id,
    CASE WHEN v_passed THEN 'completed' ELSE 'in_progress' END,
    p_score,
    p_score,
    1,
    pg_catalog.now(),
    pg_catalog.now(),
    p_attempt_id,
    CASE WHEN v_passed THEN pg_catalog.now() ELSE NULL END
  )
  ON CONFLICT (user_id, module_id) DO UPDATE
  SET status = CASE
        WHEN public.financial_literacy_progress.status = 'completed' OR v_passed THEN 'completed'
        ELSE 'in_progress'
      END,
      last_quiz_score = p_score,
      best_quiz_score = GREATEST(
        COALESCE(public.financial_literacy_progress.best_quiz_score, p_score),
        p_score
      ),
      attempts_count = public.financial_literacy_progress.attempts_count + 1,
      started_at = COALESCE(public.financial_literacy_progress.started_at, pg_catalog.now()),
      last_attempted_at = pg_catalog.now(),
      last_attempt_id = p_attempt_id,
      completed_at = CASE
        WHEN public.financial_literacy_progress.status = 'completed'
          THEN public.financial_literacy_progress.completed_at
        WHEN v_passed
          THEN pg_catalog.now()
        ELSE NULL
      END
  WHERE public.financial_literacy_progress.last_attempt_id IS DISTINCT FROM EXCLUDED.last_attempt_id
  RETURNING * INTO v_progress;

  -- If the conflict WHERE skipped the update, this request is a retry of the
  -- most recent attempt. Fetch the existing row in a fresh READ COMMITTED
  -- statement so retries never mutate scores/timestamps (including `updated_at`
  -- via trigger) and concurrent duplicate first-attempts still return the row.
  IF NOT FOUND THEN
    SELECT *
    INTO STRICT v_progress
    FROM public.financial_literacy_progress AS p
    WHERE p.user_id = p_user_id
      AND p.module_id = p_module_id;
  END IF;

  RETURN v_progress;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_quiz_attempt(uuid, text, smallint, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_quiz_attempt(uuid, text, smallint, uuid) TO service_role;

COMMENT ON FUNCTION public.record_quiz_attempt(uuid, text, smallint, uuid) IS
  'service_role-only RPC. Caller must derive p_user_id from verified auth session and grade quiz server-side.';
