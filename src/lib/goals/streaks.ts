export type StreakContributionInput = {
  amount: number | string;
  contribution_date: string;
};

export type StreakGoalInput = {
  status: string;
  is_target_reached?: boolean | null;
};

export type MilestoneBadge = {
  id: string;
  title: string;
  description: string;
  earned: boolean;
  progressLabel: string;
};

export type SavingsStreaksAndBadgesSummary = {
  todayIsoDate: string;
  currentStreak: number;
  bestStreak: number;
  activeDaysCount: number;
  savedToday: boolean;
  totalDeposits: number;
  totalSaved: number;
  completedGoalsCount: number;
  badges: MilestoneBadge[];
};

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

const istDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const inrWholeFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

function toFiniteNumber(value: number | string | null | undefined): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getIstTodayIsoDate(): string {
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

function parseIsoDateToDayIndex(value: string | null | undefined): number | null {
  if (!value) {
    return null;
  }

  const candidate = value.trim().slice(0, 10);
  const match = DATE_PATTERN.exec(candidate);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  return Math.floor(utcDate.getTime() / MS_PER_DAY);
}

/**
 * Deterministically computes daily savings streaks (in IST) and milestone
 * badges from existing contributions and goals.
 */
export function calculateSavingsStreaksAndBadges(input: {
  contributions: StreakContributionInput[];
  goals: StreakGoalInput[];
  today?: string;
}): SavingsStreaksAndBadgesSummary {
  const todayIsoDate =
    input.today && parseIsoDateToDayIndex(input.today) !== null
      ? input.today.trim().slice(0, 10)
      : getIstTodayIsoDate();

  const todayDayIndex = parseIsoDateToDayIndex(todayIsoDate) ?? 0;

  const activeDayIndices = new Set<number>();
  let totalSaved = 0;

  for (const contribution of input.contributions) {
    const amount = Math.max(toFiniteNumber(contribution.amount), 0);
    totalSaved += amount;

    const dayIndex = parseIsoDateToDayIndex(contribution.contribution_date);
    // Exclude future-dated deposits from streak calculations.
    if (dayIndex !== null && dayIndex <= todayDayIndex) {
      activeDayIndices.add(dayIndex);
    }
  }

  const sortedDays = Array.from(activeDayIndices).sort((a, b) => a - b);

  let bestStreak = 0;
  let runningStreak = 0;
  let prevDay: number | null = null;

  for (const day of sortedDays) {
    if (prevDay !== null && day === prevDay + 1) {
      runningStreak += 1;
    } else {
      runningStreak = 1;
    }
    if (runningStreak > bestStreak) {
      bestStreak = runningStreak;
    }
    prevDay = day;
  }

  const savedToday = activeDayIndices.has(todayDayIndex);
  const savedYesterday = activeDayIndices.has(todayDayIndex - 1);

  let currentStreak = 0;
  if (savedToday || savedYesterday) {
    let cursor = savedToday ? todayDayIndex : todayDayIndex - 1;
    while (activeDayIndices.has(cursor)) {
      currentStreak += 1;
      cursor -= 1;
    }
  }

  const totalDeposits = input.contributions.length;
  const completedGoalsCount = input.goals.filter(
    (goal) => goal.status === "completed" || goal.is_target_reached === true
  ).length;

  const badges: MilestoneBadge[] = [
    {
      id: "first-step",
      title: "First Step",
      description: "Record your first savings deposit.",
      earned: totalDeposits >= 1,
      progressLabel:
        totalDeposits >= 1 ? "Completed" : `${totalDeposits} / 1 deposit`,
    },
    {
      id: "habit-builder",
      title: "Habit Builder",
      description: "Record at least 5 savings deposits.",
      earned: totalDeposits >= 5,
      progressLabel:
        totalDeposits >= 5
          ? "Completed"
          : `${Math.min(totalDeposits, 5)} / 5 deposits`,
    },
    {
      id: "steady-saver",
      title: "Steady Saver",
      description: "Reach a 3-day consecutive savings streak.",
      earned: bestStreak >= 3,
      progressLabel:
        bestStreak >= 3
          ? "Completed"
          : `${Math.min(bestStreak, 3)} / 3 days`,
    },
    {
      id: "weekly-champion",
      title: "Weekly Champion",
      description: "Reach a 7-day consecutive savings streak.",
      earned: bestStreak >= 7,
      progressLabel:
        bestStreak >= 7
          ? "Completed"
          : `${Math.min(bestStreak, 7)} / 7 days`,
    },
    {
      id: "thousand-milestone",
      title: "₹1,000 Milestone",
      description: "Save a total of ₹1,000 or more across your goals.",
      earned: totalSaved >= 1000,
      progressLabel:
        totalSaved >= 1000
          ? "Completed"
          : `${inrWholeFormatter.format(Math.floor(Math.min(totalSaved, 1000)))} / ₹1,000`,
    },
    {
      id: "goal-finisher",
      title: "Goal Finisher",
      description: "Complete or reach the target for a savings goal.",
      earned: completedGoalsCount >= 1,
      progressLabel:
        completedGoalsCount >= 1
          ? "Completed"
          : `${completedGoalsCount} / 1 goal`,
    },
  ];

  return {
    todayIsoDate,
    currentStreak,
    bestStreak,
    activeDaysCount: activeDayIndices.size,
    savedToday,
    totalDeposits,
    totalSaved,
    completedGoalsCount,
    badges,
  };
}
