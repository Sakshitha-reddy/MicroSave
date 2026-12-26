export type GoalDeadlineStatus =
  | "reached"
  | "paused"
  | "overdue"
  | "on_track"
  | "needs_boost";

export type GoalPacingInput = {
  targetDate: string | null | undefined;
  createdAt: string | null | undefined;
  targetAmount: number | string | null | undefined;
  savedAmount: number | string | null | undefined;
  remainingAmount: number | string | null | undefined;
  status: string;
  isTargetReached?: boolean;
  today?: string;
};

export type GoalPacingSummary = {
  targetDate: string;
  daysRemaining: number;
  requiredPerWeek: number | null;
  requiredPerMonth: number | null;
  deadlineStatus: GoalDeadlineStatus;
};

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

const istDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toFiniteNumber(value: number | string | null | undefined): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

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

function parseIsoDateToUtcMs(value: string | null | undefined): {
  isoDate: string;
  utcMs: number;
} | null {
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

  return {
    isoDate: candidate,
    utcMs: utcDate.getTime(),
  };
}

/**
 * Computes deadline status and estimated weekly/monthly savings pace for a goal
 * with a valid `targetDate`. Returns `null` when no valid target date exists.
 */
export function calculateGoalPacing(
  input: GoalPacingInput
): GoalPacingSummary | null {
  const parsedTarget = parseIsoDateToUtcMs(input.targetDate);
  if (!parsedTarget) {
    return null;
  }

  const parsedToday =
    parseIsoDateToUtcMs(input.today) ??
    parseIsoDateToUtcMs(getIstTodayIsoDate());

  if (!parsedToday) {
    return null;
  }

  const daysRemaining = Math.round(
    (parsedTarget.utcMs - parsedToday.utcMs) / MS_PER_DAY
  );

  const targetAmount = Math.max(toFiniteNumber(input.targetAmount), 0);
  const savedAmount = Math.max(toFiniteNumber(input.savedAmount), 0);
  const remainingAmount = Math.max(toFiniteNumber(input.remainingAmount), 0);

  let deadlineStatus: GoalDeadlineStatus;

  if (
    input.isTargetReached ||
    remainingAmount <= 0 ||
    input.status === "completed"
  ) {
    deadlineStatus = "reached";
  } else if (input.status === "paused") {
    deadlineStatus = "paused";
  } else if (daysRemaining < 0) {
    deadlineStatus = "overdue";
  } else {
    const parsedCreated = parseIsoDateToUtcMs(input.createdAt);
    if (!parsedCreated || targetAmount <= 0) {
      deadlineStatus = "on_track";
    } else {
      const totalDays = Math.round(
        (parsedTarget.utcMs - parsedCreated.utcMs) / MS_PER_DAY
      );
      const elapsedDays = Math.round(
        (parsedToday.utcMs - parsedCreated.utcMs) / MS_PER_DAY
      );

      if (totalDays <= 0 || elapsedDays <= 0) {
        deadlineStatus = "on_track";
      } else {
        const expectedSaved =
          targetAmount * Math.min(elapsedDays / totalDays, 1);
        deadlineStatus =
          savedAmount >= expectedSaved * 0.9 ? "on_track" : "needs_boost";
      }
    }
  }

  const shouldCalculatePace =
    input.status === "active" &&
    remainingAmount > 0 &&
    daysRemaining > 0 &&
    (deadlineStatus === "on_track" || deadlineStatus === "needs_boost");

  const requiredPerWeek = shouldCalculatePace
    ? roundCurrency(remainingAmount / Math.max(daysRemaining / 7, 1))
    : null;

  const requiredPerMonth =
    shouldCalculatePace && daysRemaining >= 28
      ? roundCurrency(remainingAmount / (daysRemaining / 30))
      : null;

  return {
    targetDate: parsedTarget.isoDate,
    daysRemaining,
    requiredPerWeek,
    requiredPerMonth,
    deadlineStatus,
  };
}
