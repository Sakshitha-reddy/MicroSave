import type { SavingsAnalyticsSummary } from "@/lib/analytics/savings";
import {
  calculateGoalPacing,
  type GoalPacingSummary,
} from "@/lib/goals/pacing";
import type { SavingsStreaksAndBadgesSummary } from "@/lib/goals/streaks";

export type SavingsInsightTone = "positive" | "attention" | "tip";

export type SavingsInsightCategory = "target" | "goal" | "momentum" | "habit";

export type SavingsInsight = {
  id: string;
  title: string;
  description: string;
  tone: SavingsInsightTone;
  category: SavingsInsightCategory;
  ctaLabel?: string;
  href?: string;
};

export type SavingsInsightGoalInput = {
  id: string;
  name: string;
  status: string;
  target_date: string | null;
  created_at: string;
  target_amount: number | string;
  saved_amount: number | string;
  remaining_amount: number | string;
  is_target_reached?: boolean;
};

export type GenerateSavingsInsightsInput = {
  analytics: SavingsAnalyticsSummary;
  streaks: SavingsStreaksAndBadgesSummary;
  goals: readonly SavingsInsightGoalInput[];
  monthlySavingsTarget: number | null;
  hasSavingsError?: boolean;
  hasContributionsError?: boolean;
  hasProfileError?: boolean;
  today?: string;
};

const MAX_INSIGHTS = 4;

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatInr(value: number): string {
  return inrFormatter.format(Number.isFinite(value) ? value : 0);
}

function addUniqueInsight(
  list: SavingsInsight[],
  seenIds: Set<string>,
  insight: SavingsInsight
): void {
  if (list.length >= MAX_INSIGHTS || seenIds.has(insight.id)) {
    return;
  }
  seenIds.add(insight.id);
  list.push(insight);
}

function buildMonthlyTargetInsight(input: {
  monthlySavingsTarget: number | null;
  currentMonthTotal: number;
}): SavingsInsight | null {
  const { monthlySavingsTarget, currentMonthTotal } = input;

  if (monthlySavingsTarget === null) {
    return {
      id: "monthly-target-unset",
      title: "Set a comfortable monthly target",
      description:
        "Choosing a small monthly ₹ target that fits your budget makes it easier to see your progress at a glance.",
      tone: "tip",
      category: "target",
      ctaLabel: "Set monthly target",
      href: "#monthly-savings-target",
    };
  }

  if (!Number.isFinite(monthlySavingsTarget) || monthlySavingsTarget <= 0) {
    return null;
  }

  const safeCurrent = Math.max(currentMonthTotal, 0);
  const remaining = Math.max(monthlySavingsTarget - safeCurrent, 0);
  const percent = Math.min(
    Math.round((safeCurrent / monthlySavingsTarget) * 100),
    100
  );

  if (remaining === 0) {
    return {
      id: "monthly-target-reached",
      title: "Monthly savings target reached",
      description: `You have saved ${formatInr(safeCurrent)} this month, meeting your ${formatInr(monthlySavingsTarget)} target. Anything extra you add is a bonus.`,
      tone: "positive",
      category: "target",
      ctaLabel: "View target",
      href: "#monthly-savings-target",
    };
  }

  if (percent >= 75) {
    return {
      id: "monthly-target-close",
      title: "Almost at your monthly target",
      description: `You are ${percent}% of the way to your ${formatInr(monthlySavingsTarget)} monthly target, with ${formatInr(remaining)} remaining if your budget allows.`,
      tone: "positive",
      category: "target",
      ctaLabel: "View target",
      href: "#monthly-savings-target",
    };
  }

  return {
    id: "monthly-target-progress",
    title: "Monthly target in progress",
    description: `You have saved ${formatInr(safeCurrent)} (${percent}%) toward your ${formatInr(monthlySavingsTarget)} monthly target. Small deposits whenever you can add up.`,
    tone: "tip",
    category: "target",
    ctaLabel: "View target",
    href: "#monthly-savings-target",
  };
}

function buildGoalDeadlineInsight(input: {
  goals: readonly SavingsInsightGoalInput[];
  today?: string;
}): SavingsInsight | null {
  const activeGoals = input.goals.filter((goal) => goal.status === "active");

  if (activeGoals.length === 0) {
    if (input.goals.length === 0) {
      return {
        id: "goal-create-first",
        title: "Start with one clear savings goal",
        description:
          "Giving your savings a purpose—such as an emergency cushion or household expense—helps turn small amounts into steady progress.",
        tone: "tip",
        category: "goal",
        ctaLabel: "Create a goal",
        href: "#savings-goals",
      };
    }
    return null;
  }

  const pacedGoals: Array<{
    goal: SavingsInsightGoalInput;
    pacing: GoalPacingSummary;
  }> = [];

  for (const goal of activeGoals) {
    const pacing = calculateGoalPacing({
      targetDate: goal.target_date,
      createdAt: goal.created_at,
      targetAmount: goal.target_amount,
      savedAmount: goal.saved_amount,
      remainingAmount: goal.remaining_amount,
      status: goal.status,
      isTargetReached: goal.is_target_reached,
      today: input.today,
    });
    if (pacing) {
      pacedGoals.push({ goal, pacing });
    }
  }

  const overdueGoal = pacedGoals
    .filter((entry) => entry.pacing.deadlineStatus === "overdue")
    .sort((a, b) => a.pacing.daysRemaining - b.pacing.daysRemaining)[0];

  if (overdueGoal) {
    return {
      id: "goal-deadline-overdue",
      title: `"${overdueGoal.goal.name}" is past its target date`,
      description:
        "Life happens—you can adjust the target date to a more comfortable timeline or add a small deposit whenever you are ready.",
      tone: "attention",
      category: "goal",
      ctaLabel: "Review goals",
      href: "#savings-goals",
    };
  }

  const boostGoal = pacedGoals
    .filter((entry) => entry.pacing.deadlineStatus === "needs_boost")
    .sort((a, b) => a.pacing.daysRemaining - b.pacing.daysRemaining)[0];

  if (boostGoal) {
    const paceHint =
      boostGoal.pacing.requiredPerWeek !== null
        ? ` About ${formatInr(boostGoal.pacing.requiredPerWeek)}/week would keep it on schedule if that fits your budget.`
        : "";
    return {
      id: "goal-deadline-needs-boost",
      title: `"${boostGoal.goal.name}" could use a gentle boost`,
      description: `There ${boostGoal.pacing.daysRemaining === 1 ? "is" : "are"} ${boostGoal.pacing.daysRemaining} ${boostGoal.pacing.daysRemaining === 1 ? "day" : "days"} left for this goal.${paceHint}`,
      tone: "attention",
      category: "goal",
      ctaLabel: "Review goal",
      href: "#savings-goals",
    };
  }

  const onTrackGoal = pacedGoals
    .filter((entry) => entry.pacing.deadlineStatus === "on_track")
    .sort((a, b) => a.pacing.daysRemaining - b.pacing.daysRemaining)[0];

  if (onTrackGoal) {
    return {
      id: "goal-deadline-on-track",
      title: `On track for "${onTrackGoal.goal.name}"`,
      description:
        "Your current pace keeps this goal comfortably on schedule. Keep saving at a rhythm that works for you.",
      tone: "positive",
      category: "goal",
      ctaLabel: "View goals",
      href: "#savings-goals",
    };
  }

  return null;
}

function buildMomentumInsight(
  analytics: SavingsAnalyticsSummary
): SavingsInsight | null {
  const { monthOverMonth, totalContributionCount } = analytics;

  if (totalContributionCount === 0) {
    return null;
  }

  if (
    monthOverMonth.previousMonthTotal === 0 &&
    monthOverMonth.currentMonthTotal > 0
  ) {
    return {
      id: "momentum-new-this-month",
      title: "Strong start this month",
      description: `You have already saved ${formatInr(monthOverMonth.currentMonthTotal)} this month. Every deposit builds your momentum.`,
      tone: "positive",
      category: "momentum",
      ctaLabel: "View analytics",
      href: "#savings-analytics",
    };
  }

  if (monthOverMonth.direction === "up" && monthOverMonth.amountChange > 0) {
    const percentNote =
      monthOverMonth.percentChange !== null
        ? ` (+${monthOverMonth.percentChange}%)`
        : "";
    return {
      id: "momentum-up",
      title: "Ahead of last month's pace",
      description: `You have saved ${formatInr(monthOverMonth.amountChange)} more this month than last month${percentNote}.`,
      tone: "positive",
      category: "momentum",
      ctaLabel: "View analytics",
      href: "#savings-analytics",
    };
  }

  if (
    monthOverMonth.direction === "down" &&
    monthOverMonth.previousMonthTotal > 0
  ) {
    return {
      id: "momentum-gentle-dip",
      title: "A quieter savings month so far",
      description: `You saved ${formatInr(monthOverMonth.previousMonthTotal)} last month and ${formatInr(monthOverMonth.currentMonthTotal)} so far this month. Even a small deposit when convenient helps.`,
      tone: "tip",
      category: "momentum",
      ctaLabel: "View analytics",
      href: "#savings-analytics",
    };
  }

  return null;
}

function buildStreakHabitInsight(input: {
  streaks: SavingsStreaksAndBadgesSummary;
  hasActiveGoal: boolean;
}): SavingsInsight | null {
  const { streaks, hasActiveGoal } = input;

  if (streaks.totalDeposits === 0) {
    return {
      id: "habit-first-deposit",
      title: "Log your first small deposit",
      description:
        "Even ₹10 or ₹50 counts. Recording your first deposit starts your savings streak and unlocks your First Step badge.",
      tone: "tip",
      category: "habit",
      ctaLabel: hasActiveGoal ? "Record a deposit" : "Create a goal",
      href: "#savings-goals",
    };
  }

  if (streaks.currentStreak > 0 && !streaks.savedToday) {
    return {
      id: "habit-keep-streak",
      title: `Keep your ${streaks.currentStreak}-day streak going`,
      description:
        "If you can set aside a small amount today, logging a deposit will extend your active daily streak.",
      tone: "attention",
      category: "habit",
      ctaLabel: "View streaks",
      href: "#streaks-and-milestones",
    };
  }

  if (streaks.currentStreak >= 3 && streaks.savedToday) {
    return {
      id: "habit-streak-strong",
      title: `${streaks.currentStreak}-day saving streak active`,
      description:
        "Consistent small deposits are one of the best ways to build lasting financial resilience.",
      tone: "positive",
      category: "habit",
      ctaLabel: "View streaks",
      href: "#streaks-and-milestones",
    };
  }

  return null;
}

/**
 * Generates up to 4 prioritized, encouraging, deterministic savings insights
 * from existing analytics, goal pacing, and streak summaries.
 */
export function generateSavingsInsights(
  input: GenerateSavingsInsightsInput
): SavingsInsight[] {
  const insights: SavingsInsight[] = [];
  const seenIds = new Set<string>();

  const canUseGoals = !input.hasSavingsError;
  const canUseContributions = !input.hasContributionsError;
  const canUseProfile = !input.hasProfileError;

  if (!canUseGoals && !canUseContributions) {
    return insights;
  }

  // 1. Goal deadline / starter goal insight
  if (canUseGoals) {
    const goalInsight = buildGoalDeadlineInsight({
      goals: input.goals,
      today: input.today,
    });
    if (goalInsight) {
      addUniqueInsight(insights, seenIds, goalInsight);
    }
  }

  // 2. Streak / habit nudge
  if (canUseContributions) {
    const hasActiveGoal =
      canUseGoals && input.goals.some((goal) => goal.status === "active");
    const habitInsight = buildStreakHabitInsight({
      streaks: input.streaks,
      hasActiveGoal,
    });
    if (habitInsight) {
      addUniqueInsight(insights, seenIds, habitInsight);
    }
  }

  // 3. Monthly target progress
  if (canUseProfile && canUseContributions) {
    const targetInsight = buildMonthlyTargetInsight({
      monthlySavingsTarget: input.monthlySavingsTarget,
      currentMonthTotal: input.analytics.monthOverMonth.currentMonthTotal,
    });
    if (targetInsight) {
      addUniqueInsight(insights, seenIds, targetInsight);
    }
  }

  // 4. Month-over-month momentum
  if (canUseContributions) {
    const momentumInsight = buildMomentumInsight(input.analytics);
    if (momentumInsight) {
      addUniqueInsight(insights, seenIds, momentumInsight);
    }
  }

  return insights;
}
