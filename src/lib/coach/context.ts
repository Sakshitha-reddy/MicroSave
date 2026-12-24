import type {
  MonthOverMonthComparison,
  SavingsAnalyticsSummary,
} from "@/lib/analytics/savings";

export type CoachGoalInput = {
  name: string;
  category: string;
  status: string;
  target_amount: number | string;
  saved_amount: number | string;
  remaining_amount: number | string;
  progress_percent: number | string;
  target_date: string | null;
};

export type CoachLiteracyModuleInput = {
  id: string;
  title: string;
  sort_order: number;
};

export type CoachLiteracyProgressStatus =
  | "not_started"
  | "in_progress"
  | "completed";

export type CoachLiteracyProgressInput = {
  module_id: string;
  status: CoachLiteracyProgressStatus;
  best_quiz_score: number | null;
};

export type CoachGoalSummary = {
  name: string;
  category: string;
  status: string;
  savedAmount: number;
  targetAmount: number;
  remainingAmount: number;
  progressPercent: number;
  targetDate: string | null;
};

export type CoachLiteracyModuleSummary = {
  title: string;
  status: CoachLiteracyProgressStatus;
  bestQuizScore: number | null;
};

export type CoachContext = {
  currency: "INR";
  monthlySavingsTarget: number | null;
  monthlyTargetProgressPercent: number | null;
  savings: {
    totalRecorded: number;
    totalDepositCount: number;
    averageDeposit: number;
    currentMonthTotal: number;
    previousMonthTotal: number;
    monthOverMonthChange: number;
    monthOverMonthPercent: number | null;
    direction: MonthOverMonthComparison["direction"];
    recentMonthlyTrend: Array<{
      label: string;
      totalAmount: number;
      contributionCount: number;
    }>;
  };
  goals: {
    activeCount: number;
    completedCount: number;
    pausedCount: number;
    items: CoachGoalSummary[];
  };
  literacy: {
    totalModules: number;
    completedCount: number;
    inProgressCount: number;
    nextRecommendedTitle: string | null;
    modules: CoachLiteracyModuleSummary[];
  };
};

export type BuildCoachContextParams = {
  analytics: SavingsAnalyticsSummary;
  monthlySavingsTarget?: number | string | null;
  goals?: readonly CoachGoalInput[];
  literacyModules?: readonly CoachLiteracyModuleInput[];
  literacyProgress?:
    | readonly CoachLiteracyProgressInput[]
    | ReadonlyMap<string, CoachLiteracyProgressInput>;
};

function toFiniteNumber(
  value: number | string | null | undefined,
  fallback = 0
): number {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toOptionalNonNegativeNumber(
  value: number | string | null | undefined
): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return roundCurrency(parsed);
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clampPercent(value: number): number {
  return Math.min(Math.max(roundCurrency(value), 0), 100);
}

function toProgressMap(
  literacyProgress: BuildCoachContextParams["literacyProgress"]
): ReadonlyMap<string, CoachLiteracyProgressInput> {
  if (!literacyProgress) {
    return new Map();
  }
  if (literacyProgress instanceof Map) {
    return literacyProgress;
  }
  if (Array.isArray(literacyProgress)) {
    const map = new Map<string, CoachLiteracyProgressInput>();
    for (const row of literacyProgress) {
      map.set(row.module_id, row);
    }
    return map;
  }
  return literacyProgress as ReadonlyMap<string, CoachLiteracyProgressInput>;
}

/**
 * Builds a minimal, privacy-safe summary of the user's savings, goals, and
 * financial literacy progress for coaching prompts. Excludes PII and IDs.
 */
export function buildCoachContext(params: BuildCoachContextParams): CoachContext {
  const { analytics } = params;
  const normalizedTarget = toOptionalNonNegativeNumber(
    params.monthlySavingsTarget
  );

  const currentMonthTotal = roundCurrency(
    Math.max(toFiniteNumber(analytics.monthOverMonth.currentMonthTotal), 0)
  );

  let monthlyTargetProgressPercent: number | null = null;
  if (normalizedTarget !== null) {
    if (normalizedTarget === 0) {
      monthlyTargetProgressPercent = 100;
    } else {
      monthlyTargetProgressPercent = clampPercent(
        (currentMonthTotal / normalizedTarget) * 100
      );
    }
  }

  const rawGoals = params.goals ?? [];
  let activeCount = 0;
  let completedCount = 0;
  let pausedCount = 0;
  const goalItems: CoachGoalSummary[] = [];

  for (const goal of rawGoals) {
    if (goal.status === "archived") {
      continue;
    }

    if (goal.status === "active") {
      activeCount += 1;
    } else if (goal.status === "completed") {
      completedCount += 1;
    } else if (goal.status === "paused") {
      pausedCount += 1;
    }

    goalItems.push({
      name: goal.name.trim(),
      category: goal.category,
      status: goal.status,
      savedAmount: roundCurrency(Math.max(toFiniteNumber(goal.saved_amount), 0)),
      targetAmount: roundCurrency(
        Math.max(toFiniteNumber(goal.target_amount), 0)
      ),
      remainingAmount: roundCurrency(
        Math.max(toFiniteNumber(goal.remaining_amount), 0)
      ),
      progressPercent: clampPercent(toFiniteNumber(goal.progress_percent)),
      targetDate: goal.target_date ?? null,
    });
  }

  const sortedModules = [...(params.literacyModules ?? [])].sort(
    (a, b) => a.sort_order - b.sort_order
  );
  const progressMap = toProgressMap(params.literacyProgress);

  let literacyCompletedCount = 0;
  let literacyInProgressCount = 0;
  let firstInProgressTitle: string | null = null;
  let firstNotStartedTitle: string | null = null;

  const moduleSummaries: CoachLiteracyModuleSummary[] = sortedModules.map(
    (mod) => {
      const progress = progressMap.get(mod.id);
      const status: CoachLiteracyProgressStatus =
        progress?.status ?? "not_started";

      if (status === "completed") {
        literacyCompletedCount += 1;
      } else if (status === "in_progress") {
        literacyInProgressCount += 1;
        if (firstInProgressTitle === null) {
          firstInProgressTitle = mod.title;
        }
      } else if (firstNotStartedTitle === null) {
        firstNotStartedTitle = mod.title;
      }

      const bestQuizScore =
        progress?.best_quiz_score !== null &&
        progress?.best_quiz_score !== undefined &&
        Number.isFinite(progress.best_quiz_score)
          ? progress.best_quiz_score
          : null;

      return {
        title: mod.title,
        status,
        bestQuizScore,
      };
    }
  );

  const nextRecommendedTitle = firstInProgressTitle ?? firstNotStartedTitle;

  return {
    currency: "INR",
    monthlySavingsTarget: normalizedTarget,
    monthlyTargetProgressPercent,
    savings: {
      totalRecorded: roundCurrency(
        Math.max(toFiniteNumber(analytics.totalAmount), 0)
      ),
      totalDepositCount: Math.max(
        Math.trunc(toFiniteNumber(analytics.totalContributionCount)),
        0
      ),
      averageDeposit: roundCurrency(
        Math.max(toFiniteNumber(analytics.averageContributionAmount), 0)
      ),
      currentMonthTotal,
      previousMonthTotal: roundCurrency(
        Math.max(toFiniteNumber(analytics.monthOverMonth.previousMonthTotal), 0)
      ),
      monthOverMonthChange: roundCurrency(
        toFiniteNumber(analytics.monthOverMonth.amountChange)
      ),
      monthOverMonthPercent:
        analytics.monthOverMonth.percentChange !== null &&
        Number.isFinite(analytics.monthOverMonth.percentChange)
          ? roundCurrency(analytics.monthOverMonth.percentChange)
          : null,
      direction: analytics.monthOverMonth.direction,
      recentMonthlyTrend: analytics.monthlyTrend.map((point) => ({
        label: point.label,
        totalAmount: roundCurrency(
          Math.max(toFiniteNumber(point.totalAmount), 0)
        ),
        contributionCount: Math.max(
          Math.trunc(toFiniteNumber(point.contributionCount)),
          0
        ),
      })),
    },
    goals: {
      activeCount,
      completedCount,
      pausedCount,
      items: goalItems,
    },
    literacy: {
      totalModules: sortedModules.length,
      completedCount: literacyCompletedCount,
      inProgressCount: literacyInProgressCount,
      nextRecommendedTitle,
      modules: moduleSummaries,
    },
  };
}
