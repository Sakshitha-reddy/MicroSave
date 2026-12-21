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
