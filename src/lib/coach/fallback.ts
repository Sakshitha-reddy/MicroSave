import type { CoachContext } from "@/lib/coach/context";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatInr(value: number): string {
  return inrFormatter.format(Number.isFinite(value) ? value : 0);
}

function buildTargetSummary(context: CoachContext): string {
  const { monthlySavingsTarget, monthlyTargetProgressPercent, savings } =
    context;
  const savedThisMonth = formatInr(savings.currentMonthTotal);

  if (monthlySavingsTarget === null) {
    return `You have saved ${savedThisMonth} this month, and you do not have a monthly target set yet. Setting even a small monthly ₹ target can help you track your pace.`;
  }

  if (monthlySavingsTarget === 0) {
    return `You have saved ${savedThisMonth} this month against your ${formatInr(0)} monthly target.`;
  }

  const remaining = Math.max(
    monthlySavingsTarget - savings.currentMonthTotal,
    0
  );
  const percent = monthlyTargetProgressPercent ?? 0;

  if (remaining === 0) {
    return `Great consistency—you have saved ${savedThisMonth} this month and reached your ${formatInr(monthlySavingsTarget)} monthly target (${percent}%).`;
  }

  return `You have saved ${savedThisMonth} this month, which is ${percent}% of your ${formatInr(monthlySavingsTarget)} monthly target. You have ${formatInr(remaining)} left to reach this month's target.`;
}

function buildGoalsSummary(context: CoachContext): string {
  const { goals } = context;

  if (goals.items.length === 0) {
    return "You do not have any active or paused savings goals yet. Creating one simple goal—such as an emergency cushion—gives your deposits a clear purpose.";
  }

  const activeGoals = goals.items.filter((goal) => goal.status === "active");
  const focusGoal = activeGoals[0] ?? goals.items[0];

  if (!focusGoal) {
    return `You have ${goals.completedCount} completed ${goals.completedCount === 1 ? "goal" : "goals"} so far.`;
  }

  if (focusGoal.status === "completed") {
    return `You have ${goals.completedCount} completed ${goals.completedCount === 1 ? "goal" : "goals"}, including "${focusGoal.name}" (${formatInr(focusGoal.savedAmount)} saved). You can start a new goal whenever you are ready.`;
  }

  return `You have ${goals.activeCount} active ${goals.activeCount === 1 ? "goal" : "goals"}. Your "${focusGoal.name}" goal is at ${Math.round(focusGoal.progressPercent)}% (${formatInr(focusGoal.savedAmount)} of ${formatInr(focusGoal.targetAmount)}, with ${formatInr(focusGoal.remainingAmount)} remaining).`;
}

function buildLiteracySummary(context: CoachContext): string {
  const { literacy } = context;

  if (literacy.totalModules === 0) {
    return "Financial literacy lessons are not available right now, so focus on logging small, steady deposits when you can.";
  }

  if (literacy.nextRecommendedTitle) {
    return `You have completed ${literacy.completedCount} of ${literacy.totalModules} financial literacy lessons. A helpful next step is "${literacy.nextRecommendedTitle}".`;
  }

  return `You have completed all ${literacy.totalModules} financial literacy lessons! Feel free to revisit any quiz to keep those habits fresh.`;
}

/**
 * Generates a short, deterministic, beginner-friendly coaching reply using
 * only the real figures in `CoachContext`.
 */
export function generateFallbackCoachReply(
  context: CoachContext,
  question: string
): string {
  const normalized = question.toLowerCase();

  const asksAboutTarget =
    /\b(target|month|monthly|pace|track|limit)\b/.test(normalized);
  const asksAboutGoals =
    /\b(goal|goals|emergency|education|healthcare|housing|livelihood|household|milestone|progress)\b/.test(
      normalized
    );
  const asksAboutLiteracy =
    /\b(lesson|lessons|learn|quiz|quizzes|module|modules|literacy|study|topic)\b/.test(
      normalized
    );

  const parts: string[] = [];

  if (asksAboutTarget) {
    parts.push(buildTargetSummary(context));
  }
  if (asksAboutGoals) {
    parts.push(buildGoalsSummary(context));
  }
  if (asksAboutLiteracy) {
    parts.push(buildLiteracySummary(context));
  }

  if (parts.length > 0) {
    if (!asksAboutLiteracy && context.literacy.nextRecommendedTitle) {
      parts.push(
        `When you have a few minutes, try the "${context.literacy.nextRecommendedTitle}" lesson.`
      );
    }
    return parts.join(" ");
  }

  const { savings } = context;
  if (savings.totalDepositCount === 0) {
    return `You have recorded ${formatInr(0)} across 0 deposits so far. ${buildTargetSummary(context)} ${buildLiteracySummary(context)}`;
  }

  return `So far you have recorded ${formatInr(savings.totalRecorded)} across ${savings.totalDepositCount} ${savings.totalDepositCount === 1 ? "deposit" : "deposits"} (averaging ${formatInr(savings.averageDeposit)}). ${buildTargetSummary(context)} ${buildGoalsSummary(context)}`;
}
