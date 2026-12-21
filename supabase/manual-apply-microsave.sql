BEGIN;

-- ===========================================================================
-- Combined manual-apply script for MicroSave (Supabase SQL Editor)
-- Includes migrations 001 -> 002 -> 003 verbatim inside one transaction.
-- ===========================================================================

-- ===========================================================================
-- BEGIN MIGRATION 001: 20261220000001_core_schema.sql
-- ===========================================================================

-- Migration 001: Core Schema, Constraints, Relationships, Indexes, Profile Trigger, and Progress View
-- MicroSave — Digital Micro-Savings and Financial Literacy Coach
--
-- Notes:
--   - MicroSave tracks self-reported savings and education; it does NOT hold or move real money.
--   - Money columns use PostgreSQL numeric(12,2), never floating-point types.
--   - Upper bounds on numeric CHECK constraints (<= 10000000.00) also reject PostgreSQL 'NaN' and 'Infinity'
--     because in PostgreSQL 'NaN' sorts greater than all finite numeric values.
--   - Composite FK & auth.users deletion design:
--       * Both `ON DELETE RESTRICT` and non-deferrable `ON DELETE NO ACTION` on
--         `savings_contributions (goal_id, user_id) -> savings_goals (id, user_id)` can fail during
--         `DELETE FROM auth.users` if `savings_goals` cascades first inside its nested SPI DELETE
--         before `savings_contributions` is deleted.
--       * Instead, `savings_contributions` enforces ownership transitively through
--         `(goal_id, user_id) -> savings_goals (id, user_id) ON DELETE CASCADE` (no redundant
--         `user_id -> auth.users` FK), and a `BEFORE DELETE` trigger on `savings_goals`
--         immediately raises SQLSTATE `23503` whenever contributions exist AND the owning
--         `auth.users` row still exists.
--       * Result: standalone goal deletion with contributions is ALWAYS blocked immediately
--         (goals must be archived), cross-user contribution attachment is impossible, AND
--         hard deletion of an account in `auth.users` cascades cleanly with no trigger-order bug.

-- ---------------------------------------------------------------------------
-- 1. Helper Trigger Functions
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. User Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
-- Email is intentionally NOT duplicated here; auth.users.email is the single
-- source of truth returned by `getCurrentUser()` in src/lib/dal.ts.

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  display_name text,
  preferred_currency text NOT NULL DEFAULT 'INR',
  preferred_language text NOT NULL DEFAULT 'en',
  monthly_savings_target numeric(12,2),
  onboarding_completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT profiles_display_name_check
    CHECK (
      display_name IS NULL
      OR (
        display_name = pg_catalog.btrim(display_name)
        AND pg_catalog.char_length(display_name) BETWEEN 1 AND 80
        AND display_name !~ '[[:cntrl:]]'
      )
    ),
  CONSTRAINT profiles_preferred_currency_check
    CHECK (preferred_currency ~ '^[A-Z]{3}$'),
  CONSTRAINT profiles_preferred_language_check
    CHECK (preferred_language ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  CONSTRAINT profiles_monthly_savings_target_check
    CHECK (
      monthly_savings_target IS NULL
      OR (monthly_savings_target >= 0 AND monthly_savings_target <= 10000000.00)
    )
);

COMMENT ON TABLE public.profiles IS
  'Minimal user preferences linked 1:1 to auth.users. Does not store email, bank credentials, or card details.';

CREATE TRIGGER trg_profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Automatically create a profile row whenever a new Supabase Auth user signs up.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id)
  VALUES (NEW.id)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Idempotent backfill for any Auth users created before this migration ran.
INSERT INTO public.profiles (id)
SELECT u.id
FROM auth.users AS u
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 3. Savings Goals
-- ---------------------------------------------------------------------------
-- No `saved_amount` or `progress_percent` column is stored here; progress is
-- always derived from `public.savings_contributions` via `savings_goals_with_progress`.

CREATE TABLE public.savings_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'other',
  target_amount numeric(12,2) NOT NULL,
  currency_code text NOT NULL DEFAULT 'INR',
  target_date date,
  status text NOT NULL DEFAULT 'active',
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT savings_goals_id_user_id_key
    UNIQUE (id, user_id),
  CONSTRAINT savings_goals_name_check
    CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 1 AND 100),
  CONSTRAINT savings_goals_description_check
    CHECK (description IS NULL OR pg_catalog.char_length(description) <= 500),
  CONSTRAINT savings_goals_category_check
    CHECK (category IN ('emergency', 'education', 'healthcare', 'housing', 'livelihood', 'household', 'other')),
  CONSTRAINT savings_goals_target_amount_check
    CHECK (target_amount > 0 AND target_amount <= 10000000.00),
  CONSTRAINT savings_goals_currency_code_check
    CHECK (currency_code ~ '^[A-Z]{3}$'),
  CONSTRAINT savings_goals_status_check
    CHECK (status IN ('active', 'paused', 'completed', 'archived')),
  CONSTRAINT savings_goals_completion_consistency_check
    CHECK (
      (status = 'completed' AND completed_at IS NOT NULL)
      OR (status <> 'completed' AND completed_at IS NULL)
    )
);

COMMENT ON TABLE public.savings_goals IS
  'User-owned savings targets. Progress is derived from savings_contributions, never stored here.';
COMMENT ON COLUMN public.savings_goals.target_date IS
  'Optional target date. New/changed dates are validated against the user''s local date in the application layer.';

CREATE TRIGGER trg_savings_goals_set_updated_at
  BEFORE UPDATE ON public.savings_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Savings Contributions (Immutable: delete and re-add to correct)
-- ---------------------------------------------------------------------------

CREATE TABLE public.savings_contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id uuid NOT NULL,
  user_id uuid NOT NULL,
  amount numeric(12,2) NOT NULL,
  contribution_date date NOT NULL DEFAULT CURRENT_DATE,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),

  -- Composite FK guarantees (a) the contribution belongs to the same user as
  -- its goal, and (b) user_id exists in auth.users transitively via savings_goals.
  -- Direct deletion of a goal with contributions is blocked immediately by
  -- `trg_prevent_goal_delete_with_contributions` below, while auth.users account
  -- deletion cascades cleanly through both tables.
  CONSTRAINT savings_contributions_goal_user_fkey
    FOREIGN KEY (goal_id, user_id)
    REFERENCES public.savings_goals (id, user_id)
    ON DELETE CASCADE,
  CONSTRAINT savings_contributions_amount_check
    CHECK (amount > 0 AND amount <= 10000000.00),
  CONSTRAINT savings_contributions_note_check
    CHECK (note IS NULL OR pg_catalog.char_length(note) <= 300)
);

COMMENT ON TABLE public.savings_contributions IS
  'Immutable self-reported savings entries. Corrections are made by deleting and re-adding entries.';

-- Guard trigger: prevent deleting any savings goal that has contributions while
-- its owning auth.users account still exists. During an auth.users hard delete,
-- the parent row in auth.users is already removed before AFTER DELETE cascades
-- fire, so account deletion cascades cleanly to goals and contributions.
CREATE OR REPLACE FUNCTION public.prevent_goal_delete_with_contributions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.savings_contributions AS c
    WHERE c.goal_id = OLD.id
  ) AND EXISTS (
    SELECT 1
    FROM auth.users AS u
    WHERE u.id = OLD.user_id
  ) THEN
    RAISE EXCEPTION 'Savings goals with contributions cannot be deleted; archive them instead.'
      USING ERRCODE = '23503';
  END IF;

  RETURN OLD;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_goal_delete_with_contributions() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_prevent_goal_delete_with_contributions
  BEFORE DELETE ON public.savings_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_goal_delete_with_contributions();

-- ---------------------------------------------------------------------------
-- 5. Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX idx_savings_goals_user_status_target
  ON public.savings_goals (user_id, status, target_date);

CREATE INDEX idx_savings_goals_user_created_at
  ON public.savings_goals (user_id, created_at DESC);

CREATE INDEX idx_savings_contributions_goal_date
  ON public.savings_contributions (goal_id, contribution_date DESC);

CREATE INDEX idx_savings_contributions_user_date
  ON public.savings_contributions (user_id, contribution_date DESC);

-- ---------------------------------------------------------------------------
-- 6. Derived Savings Progress View (security_invoker enforces caller RLS)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW public.savings_goals_with_progress
WITH (security_invoker = true) AS
SELECT
  g.id,
  g.user_id,
  g.name,
  g.description,
  g.category,
  g.target_amount,
  g.currency_code,
  g.target_date,
  g.status,
  g.completed_at,
  g.created_at,
  g.updated_at,
  COALESCE(SUM(c.amount), 0)::numeric(14,2) AS saved_amount,
  GREATEST(g.target_amount - COALESCE(SUM(c.amount), 0), 0)::numeric(12,2) AS remaining_amount,
  ROUND(
    LEAST((COALESCE(SUM(c.amount), 0) / g.target_amount) * 100, 100),
    2
  )::numeric(5,2) AS progress_percent,
  (COALESCE(SUM(c.amount), 0) >= g.target_amount) AS is_target_reached,
  COUNT(c.id)::integer AS contribution_count,
  MAX(c.contribution_date) AS last_contribution_date
FROM public.savings_goals AS g
LEFT JOIN public.savings_contributions AS c
  ON c.goal_id = g.id
 AND c.user_id = g.user_id
GROUP BY g.id;

COMMENT ON VIEW public.savings_goals_with_progress IS
  'Caller-scoped (security_invoker) view deriving savings progress from savings_contributions.';

-- ===========================================================================
-- END MIGRATION 001: 20261220000001_core_schema.sql
-- ===========================================================================

-- ===========================================================================
-- BEGIN MIGRATION 002: 20261220000002_financial_literacy.sql
-- ===========================================================================

-- Migration 002: Financial Literacy Catalog, Progress Tracking, and Seed Data
-- MicroSave — Digital Micro-Savings and Financial Literacy Coach
--
-- Notes:
--   - `literacy_modules` stores module metadata and passing thresholds only.
--   - Quiz questions and correct answer keys intentionally stay in server-only
--     TypeScript modules (`import "server-only"`) and are never stored in client-
--     readable tables.

-- ---------------------------------------------------------------------------
-- 1. Literacy Modules Catalog
-- ---------------------------------------------------------------------------

CREATE TABLE public.literacy_modules (
  id text PRIMARY KEY,
  title text NOT NULL,
  summary text NOT NULL,
  sort_order smallint NOT NULL UNIQUE,
  estimated_minutes smallint NOT NULL,
  passing_score smallint NOT NULL DEFAULT 70,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT literacy_modules_id_check
    CHECK (id ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND pg_catalog.char_length(id) <= 64),
  CONSTRAINT literacy_modules_title_check
    CHECK (pg_catalog.char_length(pg_catalog.btrim(title)) BETWEEN 1 AND 120),
  CONSTRAINT literacy_modules_summary_check
    CHECK (pg_catalog.char_length(pg_catalog.btrim(summary)) BETWEEN 1 AND 400),
  CONSTRAINT literacy_modules_sort_order_check
    CHECK (sort_order > 0),
  CONSTRAINT literacy_modules_estimated_minutes_check
    CHECK (estimated_minutes BETWEEN 1 AND 180),
  CONSTRAINT literacy_modules_passing_score_check
    CHECK (passing_score BETWEEN 1 AND 100)
);

COMMENT ON TABLE public.literacy_modules IS
  'Read-only catalog of published financial literacy modules and quiz passing thresholds.';

CREATE TRIGGER trg_literacy_modules_set_updated_at
  BEFORE UPDATE ON public.literacy_modules
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. User Financial Literacy Progress
-- ---------------------------------------------------------------------------

CREATE TABLE public.financial_literacy_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  module_id text NOT NULL REFERENCES public.literacy_modules (id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'not_started',
  last_quiz_score smallint,
  best_quiz_score smallint,
  attempts_count integer NOT NULL DEFAULT 0,
  started_at timestamptz,
  last_attempted_at timestamptz,
  last_attempt_id uuid,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT financial_literacy_progress_user_module_key
    UNIQUE (user_id, module_id),
  CONSTRAINT financial_literacy_progress_status_check
    CHECK (status IN ('not_started', 'in_progress', 'completed')),
  CONSTRAINT financial_literacy_progress_last_score_check
    CHECK (last_quiz_score IS NULL OR last_quiz_score BETWEEN 0 AND 100),
  CONSTRAINT financial_literacy_progress_best_score_check
    CHECK (best_quiz_score IS NULL OR best_quiz_score BETWEEN 0 AND 100),
  CONSTRAINT financial_literacy_progress_attempts_count_check
    CHECK (attempts_count >= 0),
  CONSTRAINT financial_literacy_progress_best_gte_last_check
    CHECK (
      best_quiz_score IS NULL
      OR last_quiz_score IS NULL
      OR best_quiz_score >= last_quiz_score
    ),
  CONSTRAINT financial_literacy_progress_completed_at_check
    CHECK (
      (status = 'completed' AND completed_at IS NOT NULL)
      OR (status <> 'completed' AND completed_at IS NULL)
    ),
  CONSTRAINT financial_literacy_progress_attempts_consistency_check
    CHECK (
      (
        attempts_count = 0
        AND last_attempted_at IS NULL
        AND last_attempt_id IS NULL
        AND last_quiz_score IS NULL
        AND best_quiz_score IS NULL
      )
      OR (
        attempts_count > 0
        AND last_attempted_at IS NOT NULL
        AND last_attempt_id IS NOT NULL
        AND last_quiz_score IS NOT NULL
        AND best_quiz_score IS NOT NULL
      )
    )
);

COMMENT ON TABLE public.financial_literacy_progress IS
  'Per-user module status and server-graded quiz outcomes.';
COMMENT ON COLUMN public.financial_literacy_progress.last_attempt_id IS
  'Idempotency token for the most recent quiz submission to prevent duplicate counting on retries.';

CREATE TRIGGER trg_financial_literacy_progress_set_updated_at
  BEFORE UPDATE ON public.financial_literacy_progress
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Indexes
-- ---------------------------------------------------------------------------

CREATE INDEX idx_literacy_modules_published_order
  ON public.literacy_modules (sort_order)
  WHERE is_published = true;

CREATE INDEX idx_financial_literacy_progress_user_status
  ON public.financial_literacy_progress (user_id, status);

-- ---------------------------------------------------------------------------
-- 4. Seed Data (5 core financial literacy modules, idempotent)
-- ---------------------------------------------------------------------------

INSERT INTO public.literacy_modules (
  id,
  title,
  summary,
  sort_order,
  estimated_minutes,
  passing_score,
  is_published
)
VALUES
  (
    'budgeting-basics',
    'Tracking Household Income & Expenses',
    'Learn how to record everyday income and spending simply so you can see where money goes each week.',
    1,
    8,
    70,
    true
  ),
  (
    'needs-vs-wants',
    'Prioritizing Needs vs. Wants',
    'Practice separating essential household expenses from optional spending to free up small amounts for saving.',
    2,
    6,
    70,
    true
  ),
  (
    'emergency-fund',
    'Building a Small Emergency Cushion',
    'Understand why even a small dedicated reserve helps handle unexpected medical, repair, or income shocks.',
    3,
    10,
    70,
    true
  ),
  (
    'consistent-micro-saving',
    'The Habit of Micro-Saving',
    'See how saving small, regular amounts builds momentum and makes realistic goals achievable over time.',
    4,
    7,
    70,
    true
  ),
  (
    'avoiding-debt-traps',
    'Understanding Interest & Avoiding Debt Traps',
    'Recognize high-cost borrowing terms, compounding interest, and practical ways to reduce reliance on urgent loans.',
    5,
    10,
    70,
    true
  )
ON CONFLICT (id) DO NOTHING;

-- ===========================================================================
-- END MIGRATION 002: 20261220000002_financial_literacy.sql
-- ===========================================================================

-- ===========================================================================
-- BEGIN MIGRATION 003: 20261220000003_security_and_rpcs.sql
-- ===========================================================================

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

-- ===========================================================================
-- END MIGRATION 003: 20261220000003_security_and_rpcs.sql
-- ===========================================================================

COMMIT;
