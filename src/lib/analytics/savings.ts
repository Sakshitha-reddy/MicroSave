export type SavingsGoalAnalyticsInput = {
  id: string;
  name: string;
  category?: string;
  status?: string;
  target_amount?: number | string;
};

export type SavingsContributionAnalyticsInput = {
  goal_id: string;
  amount: number | string;
  contribution_date: string;
  savings_goals?: { name: string } | { name: string }[] | null;
};

export type MonthlySavingsPoint = {
  month: string;
  label: string;
  shortLabel: string;
  totalAmount: number;
  contributionCount: number;
};

export type MonthOverMonthComparison = {
  currentMonth: string;
  previousMonth: string;
  currentMonthTotal: number;
  previousMonthTotal: number;
  amountChange: number;
  percentChange: number | null;
  direction: "up" | "down" | "flat";
};

export type GoalContributionSummary = {
  goalId: string;
  goalName: string;
  category: string | null;
  status: string | null;
  targetAmount: number | null;
  totalAmount: number;
  contributionCount: number;
  sharePercent: number;
};

export type CategoryContributionSummary = {
  category: string;
  totalAmount: number;
  contributionCount: number;
  goalCount: number;
  sharePercent: number;
};

export type BestSavingsMonth = {
  month: string;
  label: string;
  totalAmount: number;
  contributionCount: number;
};

export type SavingsAnalyticsSummary = {
  asOfDate: string;
  totalAmount: number;
  totalContributionCount: number;
  currentMonthContributionCount: number;
  averageContributionAmount: number;
  monthlyTrend: MonthlySavingsPoint[];
  bestMonth: BestSavingsMonth | null;
  monthOverMonth: MonthOverMonthComparison;
  goalBreakdown: GoalContributionSummary[];
  categoryBreakdown: CategoryContributionSummary[];
};

const YEAR_MONTH_PATTERN = /^(\d{4})-(\d{2})(?:-\d{2})?$/;

const shortMonthFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  timeZone: "UTC",
});

const monthYearFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function toFiniteNumber(value: number | string | null | undefined): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const istDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getIstTodayIsoDate(): string {
  const parts = istDateFormatter.formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (year && month && day) {
    return `${year}-${month}-${day}`;
  }

  const istDate = new Date(Date.now() + 330 * 60_000);
  return istDate.toISOString().slice(0, 10);
}

function parseYearMonth(dateOrMonth: string): { year: number; month: number } | null {
  const match = YEAR_MONTH_PATTERN.exec(dateOrMonth.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);

  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
    return null;
  }

  return { year, month };
}

function formatYearMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

function shiftYearMonth(
  year: number,
  month: number,
  deltaMonths: number
): { year: number; month: number } {
  const zeroBasedTotal = year * 12 + (month - 1) + deltaMonths;
  const shiftedYear = Math.floor(zeroBasedTotal / 12);
  const shiftedMonth = ((zeroBasedTotal % 12) + 12) % 12 + 1;
  return { year: shiftedYear, month: shiftedMonth };
}

function formatMonthLabels(year: number, month: number): {
  label: string;
  shortLabel: string;
} {
  const utcDate = new Date(Date.UTC(year, month - 1, 1));
  return {
    label: monthYearFormatter.format(utcDate),
    shortLabel: shortMonthFormatter.format(utcDate),
  };
}

function getContributionRelationName(
  relation: SavingsContributionAnalyticsInput["savings_goals"]
): string | null {
  if (Array.isArray(relation)) {
    return relation[0]?.name ?? null;
  }
  return relation?.name ?? null;
}

/**
 * Computes pure savings analytics from goal and contribution records.
 * Uses `YYYY-MM-DD` / `YYYY-MM` string prefixes to avoid timezone shifts.
 */
export function calculateSavingsAnalytics(params: {
  goals: readonly SavingsGoalAnalyticsInput[];
  contributions: readonly SavingsContributionAnalyticsInput[];
  today?: string;
}): SavingsAnalyticsSummary {
  const fallbackToday = getIstTodayIsoDate();
  const asOfDate =
    params.today && parseYearMonth(params.today)
      ? params.today.trim().slice(0, 10)
      : fallbackToday;

  const currentYm = parseYearMonth(asOfDate) ??
    parseYearMonth(fallbackToday) ?? {
      year: new Date().getUTCFullYear(),
      month: new Date().getUTCMonth() + 1,
    };
  const currentMonthKey = formatYearMonth(currentYm.year, currentYm.month);
  const prevYm = shiftYearMonth(currentYm.year, currentYm.month, -1);
  const previousMonthKey = formatYearMonth(prevYm.year, prevYm.month);

  // Build the last 6 calendar months in chronological order (oldest -> current).
  const monthBuckets = new Map<string, MonthlySavingsPoint>();
  for (let offset = -5; offset <= 0; offset += 1) {
    const ym = shiftYearMonth(currentYm.year, currentYm.month, offset);
    const monthKey = formatYearMonth(ym.year, ym.month);
    const { label, shortLabel } = formatMonthLabels(ym.year, ym.month);
    monthBuckets.set(monthKey, {
      month: monthKey,
      label,
      shortLabel,
      totalAmount: 0,
      contributionCount: 0,
    });
  }

  const goalsById = new Map<string, SavingsGoalAnalyticsInput>();
  for (const goal of params.goals) {
    goalsById.set(goal.id, goal);
  }

  const goalAggregates = new Map<
    string,
    {
      goalId: string;
      goalName: string;
      category: string | null;
      status: string | null;
      targetAmount: number | null;
      totalAmount: number;
      contributionCount: number;
    }
  >();

  let totalAmount = 0;
  let totalContributionCount = 0;
  let currentMonthTotal = 0;
  let currentMonthContributionCount = 0;
  let previousMonthTotal = 0;

  for (const contribution of params.contributions) {
    const amount = toFiniteNumber(contribution.amount);
    if (amount <= 0) {
      continue;
    }

    totalAmount += amount;
    totalContributionCount += 1;

    const ym = parseYearMonth(contribution.contribution_date);
    if (ym) {
      const monthKey = formatYearMonth(ym.year, ym.month);

      if (monthKey === currentMonthKey) {
        currentMonthTotal += amount;
        currentMonthContributionCount += 1;
      } else if (monthKey === previousMonthKey) {
        previousMonthTotal += amount;
      }

      const bucket = monthBuckets.get(monthKey);
      if (bucket) {
        bucket.totalAmount += amount;
        bucket.contributionCount += 1;
      }
    }

    const goal = goalsById.get(contribution.goal_id);
    const existingGoalAgg = goalAggregates.get(contribution.goal_id);

    if (existingGoalAgg) {
      existingGoalAgg.totalAmount += amount;
      existingGoalAgg.contributionCount += 1;
    } else {
      goalAggregates.set(contribution.goal_id, {
        goalId: contribution.goal_id,
        goalName:
          goal?.name ??
          getContributionRelationName(contribution.savings_goals) ??
          "Savings goal",
        category: goal?.category ?? null,
        status: goal?.status ?? null,
        targetAmount:
          goal?.target_amount !== undefined
            ? roundCurrency(toFiniteNumber(goal.target_amount))
            : null,
        totalAmount: amount,
        contributionCount: 1,
      });
    }
  }

  const roundedTotalAmount = roundCurrency(totalAmount);
  const roundedCurrentMonthTotal = roundCurrency(currentMonthTotal);
  const roundedPreviousMonthTotal = roundCurrency(previousMonthTotal);
  const amountChange = roundCurrency(
    roundedCurrentMonthTotal - roundedPreviousMonthTotal
  );

  const percentChange =
    roundedPreviousMonthTotal === 0
      ? null
      : roundCurrency((amountChange / roundedPreviousMonthTotal) * 100);

  const direction: MonthOverMonthComparison["direction"] =
    amountChange > 0 ? "up" : amountChange < 0 ? "down" : "flat";

  const monthlyTrend: MonthlySavingsPoint[] = Array.from(
    monthBuckets.values()
  ).map((bucket) => ({
    ...bucket,
    totalAmount: roundCurrency(bucket.totalAmount),
  }));

  let bestMonth: BestSavingsMonth | null = null;
  for (const point of monthlyTrend) {
    if (
      point.totalAmount > 0 &&
      (bestMonth === null || point.totalAmount >= bestMonth.totalAmount)
    ) {
      bestMonth = {
        month: point.month,
        label: point.label,
        totalAmount: point.totalAmount,
        contributionCount: point.contributionCount,
      };
    }
  }

  const goalBreakdown: GoalContributionSummary[] = Array.from(
    goalAggregates.values()
  )
    .map((entry) => {
      const roundedGoalTotal = roundCurrency(entry.totalAmount);
      return {
        ...entry,
        totalAmount: roundedGoalTotal,
        sharePercent:
          roundedTotalAmount > 0
            ? roundCurrency((roundedGoalTotal / roundedTotalAmount) * 100)
            : 0,
      };
    })
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const categoryAggregates = new Map<
    string,
    {
      category: string;
      totalAmount: number;
      contributionCount: number;
      goalCount: number;
    }
  >();

  for (const goalEntry of goalAggregates.values()) {
    const normalizedCategory =
      goalEntry.category?.trim().toLowerCase() || "other";
    const existingCategoryAgg = categoryAggregates.get(normalizedCategory);

    if (existingCategoryAgg) {
      existingCategoryAgg.totalAmount += goalEntry.totalAmount;
      existingCategoryAgg.contributionCount += goalEntry.contributionCount;
      existingCategoryAgg.goalCount += 1;
    } else {
      categoryAggregates.set(normalizedCategory, {
        category: normalizedCategory,
        totalAmount: goalEntry.totalAmount,
        contributionCount: goalEntry.contributionCount,
        goalCount: 1,
      });
    }
  }

  const categoryBreakdown: CategoryContributionSummary[] = Array.from(
    categoryAggregates.values()
  )
    .map((entry) => {
      const roundedCategoryTotal = roundCurrency(entry.totalAmount);
      return {
        ...entry,
        totalAmount: roundedCategoryTotal,
        sharePercent:
          roundedTotalAmount > 0
            ? roundCurrency((roundedCategoryTotal / roundedTotalAmount) * 100)
            : 0,
      };
    })
    .sort(
      (a, b) =>
        b.totalAmount - a.totalAmount || a.category.localeCompare(b.category)
    );

  const averageContributionAmount =
    totalContributionCount > 0
      ? roundCurrency(roundedTotalAmount / totalContributionCount)
      : 0;

  return {
    asOfDate,
    totalAmount: roundedTotalAmount,
    totalContributionCount,
    currentMonthContributionCount,
    averageContributionAmount,
    monthlyTrend,
    bestMonth,
    monthOverMonth: {
      currentMonth: currentMonthKey,
      previousMonth: previousMonthKey,
      currentMonthTotal: roundedCurrentMonthTotal,
      previousMonthTotal: roundedPreviousMonthTotal,
      amountChange,
      percentChange,
      direction,
    },
    goalBreakdown,
    categoryBreakdown,
  };
}
