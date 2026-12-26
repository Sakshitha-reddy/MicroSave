import { cache, Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  History,
  LogOut,
  PiggyBank,
  Sprout,
  Target,
  Wallet,
} from "lucide-react";
import { CreateGoalForm } from "@/components/goals/create-goal-form";
import { DeleteDepositButton } from "@/components/goals/delete-deposit-button";
import { EditGoalForm } from "@/components/goals/edit-goal-form";
import { GoalStatusActions } from "@/components/goals/goal-status-actions";
import { RecordDepositForm } from "@/components/goals/record-deposit-form";
import { MonthlyTargetCard } from "@/components/analytics/monthly-target-card";
import { SavingsAnalytics } from "@/components/analytics/savings-analytics";
import { CoachCard } from "@/components/coach/coach-card";
import { OnboardingChecklist } from "@/components/profile/onboarding-checklist";
import { ProfileDialog } from "@/components/profile/profile-dialog";
import { calculateSavingsAnalytics } from "@/lib/analytics/savings";
import {
  calculateGoalPacing,
  type GoalDeadlineStatus,
} from "@/lib/goals/pacing";
import { getCurrentUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/login/actions";

type SavingsGoalProgress = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  target_amount: number | string;
  currency_code: string;
  target_date: string | null;
  status: string;
  saved_amount: number | string;
  remaining_amount: number | string;
  progress_percent: number | string;
  is_target_reached: boolean;
  contribution_count: number;
  last_contribution_date: string | null;
  created_at: string;
};

type ContributionRow = {
  id: string;
  goal_id: string;
  amount: number | string;
  contribution_date: string;
  note: string | null;
  created_at: string;
  savings_goals: { name: string } | { name: string }[] | null;
};

type LiteracyProgressStatus = "not_started" | "in_progress" | "completed";

type LiteracyModuleRow = {
  id: string;
  title: string;
  summary: string;
  sort_order: number;
  estimated_minutes: number;
  passing_score: number;
};

type LiteracyProgressRow = {
  module_id: string;
  status: LiteracyProgressStatus;
  last_quiz_score: number | null;
  best_quiz_score: number | null;
  attempts_count: number;
  completed_at: string | null;
};

function getLiteracyStatusMeta(status: LiteracyProgressStatus): {
  label: string;
  actionLabel: string;
  badgeClassName: string;
} {
  switch (status) {
    case "completed":
      return {
        label: "Completed",
        actionLabel: "Review & retake",
        badgeClassName: "bg-[#D9F2E4] text-[#14452F] border-[#B4DFC7]",
      };
    case "in_progress":
      return {
        label: "In progress",
        actionLabel: "Continue lesson",
        badgeClassName: "bg-[#FDF3D7] text-[#6B4E16] border-[#EAD39C]",
      };
    default:
      return {
        label: "Not started",
        actionLabel: "Start lesson",
        badgeClassName: "bg-[#F2F6F4] text-[#4D6B5C] border-[#D7E6DC]",
      };
  }
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const indianDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function toFiniteNumber(value: number | string | null | undefined): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatInr(value: number | string | null | undefined): string {
  return inrFormatter.format(toFiniteNumber(value));
}

function formatIndianDate(dateValue: string): string {
  const parts = dateValue.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) {
    return dateValue;
  }
  const [year, month, day] = parts;
  return indianDateFormatter.format(new Date(Date.UTC(year, month - 1, day)));
}

function getContributionGoalName(
  relation: ContributionRow["savings_goals"]
): string {
  if (Array.isArray(relation)) {
    return relation[0]?.name ?? "Savings goal";
  }
  return relation?.name ?? "Savings goal";
}

function formatStatusLabel(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function getDeadlineStatusMeta(status: GoalDeadlineStatus): {
  label: string;
  badgeClassName: string;
} {
  switch (status) {
    case "reached":
      return {
        label: "Target reached",
        badgeClassName: "border-[#B4DFC7] bg-[#D9F2E4] text-[#14452F]",
      };
    case "on_track":
      return {
        label: "On track",
        badgeClassName: "border-[#B4DFC7] bg-[#D9F2E4] text-[#14452F]",
      };
    case "needs_boost":
      return {
        label: "Needs boost",
        badgeClassName: "border-[#EAD39C] bg-[#FDF3D7] text-[#6B4E16]",
      };
    case "overdue":
      return {
        label: "Overdue",
        badgeClassName: "border-[#E7C6C2] bg-[#FDF4F3] text-[#7A2E26]",
      };
    case "paused":
      return {
        label: "Paused",
        badgeClassName: "border-[#D7E6DC] bg-[#F2F6F4] text-[#4D6B5C]",
      };
  }
}

function DashboardFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Loading savings dashboard"
      className="grid gap-10"
    >
      <section className="grid gap-4">
        <div className="grid gap-1">
          <div className="h-6 w-44 animate-pulse rounded-lg bg-[#E3EFE8]" />
          <div className="h-4 w-72 animate-pulse rounded-lg bg-[#EBF3EE]" />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-32 animate-pulse rounded-2xl border border-[#C8E4D3] bg-[#EBF7F0]/70 p-5" />
          <div className="h-32 animate-pulse rounded-2xl border border-[#E5DEC9] bg-[#F6F0E2]/70 p-5" />
          <div className="h-32 animate-pulse rounded-2xl border border-[#D1E3D8] bg-[#FFFDF8] p-5" />
        </div>
      </section>

      <section className="grid gap-4">
        <div className="grid gap-1">
          <div className="h-6 w-44 animate-pulse rounded-lg bg-[#E3EFE8]" />
          <div className="h-4 w-64 animate-pulse rounded-lg bg-[#EBF3EE]" />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="h-56 animate-pulse rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5" />
          <div className="h-56 animate-pulse rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5" />
          <div className="h-56 animate-pulse rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5" />
        </div>
      </section>
    </div>
  );
}

const getDashboardProfile = cache(async () => {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      displayName: null as string | null,
      monthlySavingsTarget: null as number | null,
      onboardingCompletedAt: null as string | null,
      hasProfileError: false,
    };
  }

  let displayName: string | null = null;
  let monthlySavingsTarget: number | null = null;
  let onboardingCompletedAt: string | null = null;
  let hasProfileError = false;

  try {
    const supabase = await createClient();
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("display_name, monthly_savings_target, onboarding_completed_at")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      hasProfileError = true;
    } else if (profileData) {
      if (typeof profileData.display_name === "string") {
        const trimmedName = profileData.display_name.trim();
        displayName = trimmedName.length > 0 ? trimmedName : null;
      }

      if (
        profileData.monthly_savings_target !== null &&
        profileData.monthly_savings_target !== undefined
      ) {
        const parsedTarget = Number(profileData.monthly_savings_target);
        monthlySavingsTarget = Number.isFinite(parsedTarget)
          ? parsedTarget
          : null;
      }

      if (typeof profileData.onboarding_completed_at === "string") {
        onboardingCompletedAt = profileData.onboarding_completed_at;
      }
    }
  } catch {
    hasProfileError = true;
  }

  return {
    user,
    displayName,
    monthlySavingsTarget,
    onboardingCompletedAt,
    hasProfileError,
  };
});

async function HeaderProfile() {
  const { user, displayName, onboardingCompletedAt } =
    await getDashboardProfile();
  if (!user) {
    return null;
  }

  return (
    <ProfileDialog
      email={user.email}
      displayName={displayName}
      isOnboardingDismissed={onboardingCompletedAt !== null}
    />
  );
}

async function HeroGreeting() {
  const { displayName } = await getDashboardProfile();
  return (
    <>{displayName ? `Welcome back, ${displayName}` : "Welcome back to MicroSave"}</>
  );
}

async function DashboardData() {
  const {
    user,
    monthlySavingsTarget,
    onboardingCompletedAt,
    hasProfileError,
  } = await getDashboardProfile();

  if (!user) {
    redirect("/login");
  }

  const supabase = await createClient();

  let allGoals: SavingsGoalProgress[] = [];
  let goals: SavingsGoalProgress[] = [];
  let archivedGoals: SavingsGoalProgress[] = [];
  let hasSavingsError = false;

  try {
    const { data, error: goalsError } = await supabase
      .from("savings_goals_with_progress")
      .select(
        "id, name, description, category, target_amount, currency_code, target_date, status, saved_amount, remaining_amount, progress_percent, is_target_reached, contribution_count, last_contribution_date, created_at"
      )
      .order("created_at", { ascending: false });

    if (goalsError) {
      hasSavingsError = true;
    } else {
      allGoals = (data ?? []) as SavingsGoalProgress[];
      goals = allGoals.filter((goal) => goal.status !== "archived");
      archivedGoals = allGoals.filter((goal) => goal.status === "archived");
    }
  } catch {
    hasSavingsError = true;
  }

  const totalSaved = goals.reduce(
    (sum, goal) => sum + toFiniteNumber(goal.saved_amount),
    0
  );
  const activeGoalsCount = goals.filter(
    (goal) => goal.status === "active"
  ).length;

  let allContributions: ContributionRow[] = [];
  let hasContributionsError = false;

  try {
    const { data, error: contributionsError } = await supabase
      .from("savings_contributions")
      .select(
        "id, goal_id, amount, contribution_date, note, created_at, savings_goals(name)"
      )
      .order("contribution_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (contributionsError) {
      hasContributionsError = true;
    } else {
      allContributions = (data ?? []) as ContributionRow[];
    }
  } catch {
    hasContributionsError = true;
  }

  const contributions = allContributions.slice(0, 20);
  const savingsAnalytics = calculateSavingsAnalytics({
    goals: allGoals,
    contributions: allContributions,
  });

  let literacyModules: LiteracyModuleRow[] = [];
  const literacyProgressByModule = new Map<string, LiteracyProgressRow>();
  let hasLiteracyError = false;

  try {
    const [modulesResult, progressResult] = await Promise.all([
      supabase
        .from("literacy_modules")
        .select(
          "id, title, summary, sort_order, estimated_minutes, passing_score"
        )
        .order("sort_order", { ascending: true }),
      supabase
        .from("financial_literacy_progress")
        .select(
          "module_id, status, last_quiz_score, best_quiz_score, attempts_count, completed_at"
        ),
    ]);

    if (modulesResult.error || progressResult.error) {
      hasLiteracyError = true;
    } else {
      literacyModules = (modulesResult.data ?? []) as LiteracyModuleRow[];
      for (const row of (progressResult.data ?? []) as LiteracyProgressRow[]) {
        literacyProgressByModule.set(row.module_id, row);
      }
    }
  } catch {
    hasLiteracyError = true;
  }

  const completedLessonsCount = literacyModules.filter(
    (mod) => literacyProgressByModule.get(mod.id)?.status === "completed"
  ).length;

  const hasMonthlyTarget = monthlySavingsTarget !== null;
  const hasSavingsGoal = !hasSavingsError && allGoals.length > 0;
  const hasDepositOrLiteracy =
    (!hasContributionsError && allContributions.length > 0) ||
    (!hasLiteracyError &&
      literacyModules.some((mod) => {
        const status = literacyProgressByModule.get(mod.id)?.status;
        return status === "in_progress" || status === "completed";
      }));

  return (
    <>
      {!hasProfileError && onboardingCompletedAt === null ? (
        <OnboardingChecklist
          hasMonthlyTarget={hasMonthlyTarget}
          hasSavingsGoal={hasSavingsGoal}
          hasDepositOrLiteracy={hasDepositOrLiteracy}
        />
      ) : null}

        <section
          id="savings-overview"
          aria-labelledby="savings-overview-heading"
          className="grid gap-4"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="savings-overview-heading"
                className="text-xl font-semibold tracking-tight text-[#14452F]"
              >
                Savings Overview
              </h2>
              <p className="text-sm text-[#4D6B5C]">
                A quick snapshot of your savings progress in Indian Rupees (₹).
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#C8E4D3] bg-[#EBF7F0] p-5 shadow-sm transition-shadow hover:shadow-md">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#22523B]">
                  Total Saved
                </p>
                <div className="flex size-9 items-center justify-center rounded-xl bg-[#14452F] text-[#E8F7EE]">
                  <Wallet className="size-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold tracking-tight text-[#14452F]">
                {hasSavingsError ? "—" : formatInr(totalSaved)}
              </p>
              <p className="mt-1.5 text-xs text-[#476657]">
                {hasSavingsError
                  ? "Unavailable right now"
                  : "Across your non-archived goals"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5DEC9] bg-[#F6F0E2] p-5 shadow-sm transition-shadow hover:shadow-md">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#4A4330]">
                  Active Goals
                </p>
                <div className="flex size-9 items-center justify-center rounded-xl bg-[#276749] text-[#FAF7F0]">
                  <Target className="size-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold tracking-tight text-[#1E3B2B]">
                {hasSavingsError ? "—" : activeGoalsCount}
              </p>
              <p className="mt-1.5 text-xs text-[#6B624B]">
                {hasSavingsError
                  ? "Unavailable right now"
                  : "Currently in progress"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#D1E3D8] bg-[#FFFDF8] p-5 shadow-sm transition-shadow hover:shadow-md">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#2C5440]">
                  Completed Lessons
                </p>
                <div className="flex size-9 items-center justify-center rounded-xl bg-[#D9F2E4] text-[#14452F]">
                  <BookOpen className="size-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold tracking-tight text-[#14452F]">
                {hasLiteracyError ? "—" : completedLessonsCount}
              </p>
              <p className="mt-1.5 text-xs text-[#4D6B5C]">
                {hasLiteracyError
                  ? "Unavailable right now"
                  : `Of ${literacyModules.length} published ${literacyModules.length === 1 ? "lesson" : "lessons"}`}
              </p>
            </div>
          </div>
        </section>

        {hasContributionsError ? (
          <section
            id="savings-analytics"
            aria-labelledby="savings-analytics-error-heading"
            className="grid gap-4"
          >
            <div>
              <h2
                id="savings-analytics-error-heading"
                className="text-xl font-semibold tracking-tight text-[#14452F]"
              >
                Savings Analytics
              </h2>
              <p className="text-sm text-[#4D6B5C]">
                Monthly momentum, goal-wise breakdown, and deposit habits in ₹.
              </p>
            </div>
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-[#E7C6C2] bg-[#FDF4F3] p-5 text-[#7A2E26] shadow-sm"
            >
              <AlertCircle
                className="mt-0.5 size-5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-semibold">
                  We couldn&apos;t load your savings analytics right now
                </h3>
                <p className="mt-1 text-sm text-[#8F3F36]">
                  Please refresh the page in a moment to try again.
                </p>
              </div>
            </div>
          </section>
        ) : (
          <SavingsAnalytics
            analytics={savingsAnalytics}
            monthlyTarget={monthlySavingsTarget}
          />
        )}

        <div id="monthly-savings-target">
          <MonthlyTargetCard
            monthlyTarget={monthlySavingsTarget}
            currentMonthTotal={savingsAnalytics.monthOverMonth.currentMonthTotal}
            hasProfileError={hasProfileError}
            hasContributionsError={hasContributionsError}
          />
        </div>

        <CoachCard />

        <section
          id="savings-goals"
          aria-labelledby="savings-goals-heading"
          className="grid gap-4"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="savings-goals-heading"
                className="text-xl font-semibold tracking-tight text-[#14452F]"
              >
                My Savings Goals
              </h2>
              <p className="text-sm text-[#4D6B5C]">
                Organize your ₹ targets into clear, achievable milestones.
              </p>
            </div>
            {!hasSavingsError ? (
              <span className="inline-flex w-fit items-center rounded-full border border-[#D7E6DC] bg-[#F2F9F5] px-3 py-1 text-xs font-medium text-[#2A5D43]">
                {goals.length} {goals.length === 1 ? "goal" : "goals"}
              </span>
            ) : null}
          </div>

          {!hasSavingsError ? <CreateGoalForm /> : null}

          {hasSavingsError ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-[#E7C6C2] bg-[#FDF4F3] p-5 text-[#7A2E26] shadow-sm"
            >
              <AlertCircle
                className="mt-0.5 size-5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-semibold">
                  We couldn&apos;t load your savings goals right now
                </h3>
                <p className="mt-1 text-sm text-[#8F3F36]">
                  Please refresh the page in a moment to try again.
                </p>
              </div>
            </div>
          ) : goals.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-8 text-center shadow-sm">
              <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
                <Target className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#14452F]">
                You haven&apos;t created a savings goal yet.
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4D6B5C]">
                When you add a goal, your saved amount in ₹ and progress toward
                your target will appear right here.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              {goals.map((goal) => {
                const progress = Math.min(
                  Math.max(toFiniteNumber(goal.progress_percent), 0),
                  100
                );
                const pacing = calculateGoalPacing({
                  targetDate: goal.target_date,
                  createdAt: goal.created_at,
                  targetAmount: goal.target_amount,
                  savedAmount: goal.saved_amount,
                  remainingAmount: goal.remaining_amount,
                  status: goal.status,
                  isTargetReached: goal.is_target_reached,
                });
                const deadlineMeta = pacing
                  ? getDeadlineStatusMeta(pacing.deadlineStatus)
                  : null;
                return (
                  <article
                    key={goal.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5 shadow-sm transition-shadow hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#E4F5EB] text-[#14452F]">
                          <Target className="size-5" aria-hidden="true" />
                        </div>
                        <span className="rounded-full bg-[#EBF7F0] px-2.5 py-0.5 text-[11px] font-medium text-[#1B5E3E]">
                          {formatStatusLabel(goal.status)}
                        </span>
                      </div>

                      <h3 className="mt-4 text-base font-semibold text-[#14452F]">
                        {goal.name}
                      </h3>
                      {goal.description ? (
                        <p className="mt-1 line-clamp-2 text-xs text-[#4D6B5C]">
                          {goal.description}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs capitalize text-[#4D6B5C]">
                          {goal.category} goal
                        </p>
                      )}
                    </div>

                    <div className="mt-5">
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                        <div className="flex items-baseline justify-between gap-1">
                          <dt className="text-[#597767]">Saved</dt>
                          <dd className="font-semibold text-[#14452F]">
                            {formatInr(goal.saved_amount)}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-1">
                          <dt className="text-[#597767]">Target</dt>
                          <dd className="font-medium text-[#22523B]">
                            {formatInr(goal.target_amount)}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-1">
                          <dt className="text-[#597767]">Remaining</dt>
                          <dd className="font-medium text-[#22523B]">
                            {formatInr(goal.remaining_amount)}
                          </dd>
                        </div>
                        <div className="flex items-baseline justify-between gap-1">
                          <dt className="text-[#597767]">Progress</dt>
                          <dd className="font-semibold text-[#1B5E3E]">
                            {Math.round(progress)}%
                          </dd>
                        </div>
                      </dl>
                      <div
                        role="progressbar"
                        aria-label={`${goal.name} savings progress`}
                        aria-valuenow={Math.round(progress)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#E3EFE8]"
                      >
                        <div
                          className="h-full rounded-full bg-[#1B5E3E]"
                          style={{ width: `${progress}%` }}
                        />
                      </div>

                      {pacing && deadlineMeta ? (
                        <div className="mt-3 rounded-xl border border-[#E3EFE8] bg-[#FAF7F0]/70 px-3 py-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="font-medium text-[#22523B]">
                              Target: {formatIndianDate(pacing.targetDate)}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${deadlineMeta.badgeClassName}`}
                            >
                              {deadlineMeta.label}
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-[#4D6B5C]">
                            <span>
                              {pacing.daysRemaining > 0
                                ? `${pacing.daysRemaining} ${pacing.daysRemaining === 1 ? "day" : "days"} left`
                                : pacing.daysRemaining === 0
                                  ? "Due today"
                                  : `${Math.abs(pacing.daysRemaining)} ${Math.abs(pacing.daysRemaining) === 1 ? "day" : "days"} overdue`}
                            </span>
                            {pacing.requiredPerWeek !== null ? (
                              <span className="font-medium text-[#14452F] tabular-nums">
                                ~{formatInr(pacing.requiredPerWeek)}/week
                                {pacing.requiredPerMonth !== null
                                  ? ` · ~${formatInr(pacing.requiredPerMonth)}/month`
                                  : ""}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      ) : null}

                      {goal.status === "active" ? (
                        <RecordDepositForm
                          goalId={goal.id}
                          goalName={goal.name}
                        />
                      ) : null}

                      <EditGoalForm
                        goal={{
                          id: goal.id,
                          name: goal.name,
                          target_amount: toFiniteNumber(goal.target_amount),
                          category: goal.category,
                          target_date: goal.target_date,
                          description: goal.description,
                        }}
                      />

                      <GoalStatusActions
                        goalId={goal.id}
                        goalName={goal.name}
                        status={goal.status}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {!hasSavingsError && archivedGoals.length > 0 ? (
          <section
            id="archived-goals"
            aria-labelledby="archived-goals-heading"
            className="grid gap-3"
          >
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2
                  id="archived-goals-heading"
                  className="text-lg font-semibold tracking-tight text-[#14452F]"
                >
                  Archived Savings Goals
                </h2>
                <p className="text-xs text-[#4D6B5C]">
                  Contribution history is preserved. Unarchive a goal to restore
                  it to your active dashboard.
                </p>
              </div>
              <span className="inline-flex w-fit items-center rounded-full border border-[#D7E6DC] bg-[#F2F9F5] px-3 py-1 text-xs font-medium text-[#2A5D43]">
                {archivedGoals.length} archived
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {archivedGoals.map((goal) => {
                const progress = Math.min(
                  Math.max(toFiniteNumber(goal.progress_percent), 0),
                  100
                );
                return (
                  <article
                    key={goal.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8]/80 p-4 shadow-sm"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#14452F]">
                          {goal.name}
                        </h3>
                        <span className="shrink-0 rounded-full bg-[#EFECE3] px-2 py-0.5 text-[11px] font-medium text-[#5A523E]">
                          {formatStatusLabel(goal.status)}
                        </span>
                      </div>

                      <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <dt className="text-[#597767]">Saved</dt>
                          <dd className="font-semibold text-[#14452F]">
                            {formatInr(goal.saved_amount)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#597767]">Target</dt>
                          <dd className="font-medium text-[#22523B]">
                            {formatInr(goal.target_amount)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[#597767]">Progress</dt>
                          <dd className="font-semibold text-[#1B5E3E]">
                            {Math.round(progress)}%
                          </dd>
                        </div>
                      </dl>

                      <div
                        role="progressbar"
                        aria-label={`${goal.name} savings progress`}
                        aria-valuenow={Math.round(progress)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E3EFE8]"
                      >
                        <div
                          className="h-full rounded-full bg-[#4A7C62]"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    <GoalStatusActions
                      goalId={goal.id}
                      goalName={goal.name}
                      status={goal.status}
                    />
                  </article>
                );
              })}
            </div>
          </section>
        ) : null}

        <section
          id="recent-deposits"
          aria-labelledby="recent-deposits-heading"
          className="grid gap-4"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="recent-deposits-heading"
                className="text-xl font-semibold tracking-tight text-[#14452F]"
              >
                Recent Deposits
              </h2>
              <p className="text-sm text-[#4D6B5C]">
                A log of your latest recorded savings contributions.
              </p>
            </div>
            <span className="inline-flex w-fit items-center rounded-full border border-[#D7E6DC] bg-[#F2F9F5] px-3 py-1 text-xs font-medium text-[#2A5D43]">
              Showing 20 most recent deposits
            </span>
          </div>

          {hasContributionsError ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-[#E7C6C2] bg-[#FDF4F3] p-5 text-[#7A2E26] shadow-sm"
            >
              <AlertCircle
                className="mt-0.5 size-5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-semibold">
                  We couldn&apos;t load your recent deposits right now
                </h3>
                <p className="mt-1 text-sm text-[#8F3F36]">
                  Please refresh the page in a moment to try again.
                </p>
              </div>
            </div>
          ) : contributions.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-8 text-center shadow-sm">
              <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
                <History className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#14452F]">
                No deposits recorded yet.
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4D6B5C]">
                Once you add a deposit to an active savings goal, your
                contribution history will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E8F0EB] rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] shadow-sm">
              {contributions.map((contribution) => (
                <div
                  key={contribution.id}
                  className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#1B5E3E]">
                      <History className="size-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#14452F]">
                        {getContributionGoalName(contribution.savings_goals)}
                      </p>
                      <p className="text-xs text-[#597767]">
                        {formatIndianDate(contribution.contribution_date)}
                      </p>
                      {contribution.note ? (
                        <p className="mt-1 text-xs text-[#4D6B5C]">
                          {contribution.note}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                    <p className="text-sm font-semibold text-[#14452F] sm:text-right">
                      +{formatInr(contribution.amount)}
                    </p>
                    <DeleteDepositButton
                      contributionId={contribution.id}
                      goalName={getContributionGoalName(
                        contribution.savings_goals
                      )}
                      formattedAmount={formatInr(contribution.amount)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          id="financial-literacy"
          aria-labelledby="financial-literacy-heading"
          className="grid gap-4"
        >
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="financial-literacy-heading"
                className="text-xl font-semibold tracking-tight text-[#14452F]"
              >
                Financial Literacy
              </h2>
              <p className="text-sm text-[#4D6B5C]">
                Bite-sized guides to help you save small and grow steadily.
              </p>
            </div>
            {!hasLiteracyError ? (
              <span className="inline-flex w-fit items-center rounded-full border border-[#D7E6DC] bg-[#F2F9F5] px-3 py-1 text-xs font-medium text-[#2A5D43]">
                {completedLessonsCount} of {literacyModules.length} completed
              </span>
            ) : null}
          </div>

          {hasLiteracyError ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-[#E7C6C2] bg-[#FDF4F3] p-5 text-[#7A2E26] shadow-sm"
            >
              <AlertCircle
                className="mt-0.5 size-5 shrink-0"
                aria-hidden="true"
              />
              <div>
                <h3 className="text-sm font-semibold">
                  We couldn&apos;t load your financial literacy lessons right
                  now
                </h3>
                <p className="mt-1 text-sm text-[#8F3F36]">
                  Please refresh the page in a moment to try again.
                </p>
              </div>
            </div>
          ) : literacyModules.length === 0 ? (
            <div className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-8 text-center shadow-sm">
              <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
                <BookOpen className="size-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#14452F]">
                No financial literacy lessons are published yet.
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4D6B5C]">
                Published lessons and your quiz progress will appear here.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {literacyModules.map((mod) => {
                const progress = literacyProgressByModule.get(mod.id);
                const status: LiteracyProgressStatus =
                  progress?.status ?? "not_started";
                const statusMeta = getLiteracyStatusMeta(status);

                return (
                  <Link
                    key={mod.id}
                    href={`/literacy/${mod.id}`}
                    className="group flex flex-col justify-between rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5 shadow-sm transition-all hover:border-[#9ECBAE] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14452F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F0]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex size-9 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#1B5E3E]">
                          <BookOpen className="size-4" aria-hidden="true" />
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <span className="rounded-full bg-[#EBF7F0] px-2.5 py-0.5 text-xs font-medium text-[#1B5E3E]">
                            {mod.estimated_minutes} min read
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusMeta.badgeClassName}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                      </div>

                      <h3 className="mt-4 text-base font-semibold text-[#14452F]">
                        {mod.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#4D6B5C]">
                        {mod.summary}
                      </p>
                    </div>

                    <div className="mt-5 grid gap-2.5 border-t border-[#E8F0EB] pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4D6B5C]">
                        <span>Pass score: {mod.passing_score}%</span>
                        <span className="font-medium text-[#1B5E3E]">
                          {progress && progress.attempts_count > 0
                            ? `Best: ${progress.best_quiz_score ?? 0}% · ${progress.attempts_count} ${progress.attempts_count === 1 ? "attempt" : "attempts"}`
                            : "Not attempted yet"}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#14452F] group-hover:text-[#1B5E3E]">
                        <span>{statusMeta.actionLabel}</span>
                        <ArrowRight
                          className="size-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
    </>
  );
}

export default function Home() {
  return (
    <div className="min-h-svh bg-[#FAF7F0] text-[#12261D]">
      <header className="sticky top-0 z-10 border-b border-[#DCE8DF] bg-[#FFFDF8]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#14452F] text-[#E6F5EC] shadow-sm">
              <Sprout className="size-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight text-[#14452F]">
                  MicroSave
                </span>
              </div>
              <p className="text-xs font-medium text-[#476657]">
                Save small. Grow steadily.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <nav
              aria-label="Dashboard sections"
              className="flex flex-wrap items-center gap-2"
            >
              <a
                href="#savings-overview"
                className="rounded-full border border-[#D4E4D9] bg-[#FFFDF8] px-3.5 py-1.5 font-medium text-[#1B4D36] transition-colors hover:border-[#9ECBAE] hover:bg-[#E8F7EE]"
              >
                Savings Overview
              </a>
              <a
                href="#savings-analytics"
                className="rounded-full border border-[#D4E4D9] bg-[#FFFDF8] px-3.5 py-1.5 font-medium text-[#1B4D36] transition-colors hover:border-[#9ECBAE] hover:bg-[#E8F7EE]"
              >
                Analytics
              </a>
              <a
                href="#microsave-coach"
                className="rounded-full border border-[#D4E4D9] bg-[#FFFDF8] px-3.5 py-1.5 font-medium text-[#1B4D36] transition-colors hover:border-[#9ECBAE] hover:bg-[#E8F7EE]"
              >
                Coach
              </a>
              <a
                href="#savings-goals"
                className="rounded-full border border-[#D4E4D9] bg-[#FFFDF8] px-3.5 py-1.5 font-medium text-[#1B4D36] transition-colors hover:border-[#9ECBAE] hover:bg-[#E8F7EE]"
              >
                My Savings Goals
              </a>
              <a
                href="#financial-literacy"
                className="rounded-full border border-[#D4E4D9] bg-[#FFFDF8] px-3.5 py-1.5 font-medium text-[#1B4D36] transition-colors hover:border-[#9ECBAE] hover:bg-[#E8F7EE]"
              >
                Financial Literacy
              </a>
            </nav>
            <Suspense
              fallback={
                <div className="h-8 w-20 animate-pulse rounded-full bg-[#E8F7EE]" />
              }
            >
              <HeaderProfile />
            </Suspense>
            <form action={logout}>
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D4E4D9] bg-[#FFFDF8] px-3.5 py-1.5 font-medium text-[#1B4D36] transition-colors hover:border-[#9ECBAE] hover:bg-[#E8F7EE]"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span>Log out</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-10 px-4 py-8 sm:px-6 sm:py-10">
        <section className="rounded-2xl border border-[#CFE3D5] bg-gradient-to-br from-[#14452F] via-[#1A563B] to-[#236B4A] p-6 text-[#FAF7F0] shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-[#B6E8CA] uppercase">
                Personal Finance Dashboard
              </p>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
                <Suspense fallback="Welcome back to MicroSave">
                  <HeroGreeting />
                </Suspense>
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#E3F3EA]">
                Track small everyday deposits in ₹, stay on top of your savings
                goals, and build lasting money habits one step at a time.
              </p>
            </div>
            <div className="inline-flex shrink-0 items-center gap-2 self-start rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-medium text-[#E9F7EF] backdrop-blur-sm sm:self-center">
              <PiggyBank className="size-4 text-[#B6E8CA]" aria-hidden="true" />
              <span>Savings &amp; literacy synced</span>
            </div>
          </div>
        </section>

        <Suspense fallback={<DashboardFallback />}>
          <DashboardData />
        </Suspense>
      </main>
    </div>
  );
}
