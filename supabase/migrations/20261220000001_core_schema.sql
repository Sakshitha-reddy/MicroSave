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
