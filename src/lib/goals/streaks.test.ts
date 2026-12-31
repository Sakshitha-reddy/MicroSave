import { describe, expect, it } from "vitest";
import {
  calculateSavingsStreaksAndBadges,
  type StreakContributionInput,
  type StreakGoalInput,
} from "@/lib/goals/streaks";

const FIXED_TODAY = "2026-04-15";

describe("calculateSavingsStreaksAndBadges", () => {
  it("returns zeroed stats and unearned badges for empty contributions and goals", () => {
    const result = calculateSavingsStreaksAndBadges({
      contributions: [],
      goals: [],
      today: FIXED_TODAY,
    });

    expect(result.todayIsoDate).toBe("2026-04-15");
    expect(result.currentStreak).toBe(0);
    expect(result.bestStreak).toBe(0);
    expect(result.activeDaysCount).toBe(0);
    expect(result.savedToday).toBe(false);
    expect(result.totalDeposits).toBe(0);
    expect(result.totalSaved).toBe(0);
    expect(result.completedGoalsCount).toBe(0);
    expect(result.badges).toHaveLength(6);
    expect(result.badges.every((badge) => badge.earned === false)).toBe(true);
  });

  it("computes consecutive days ending today", () => {
    const contributions: StreakContributionInput[] = [
      { amount: 100, contribution_date: "2026-04-13" },
      { amount: 100, contribution_date: "2026-04-14" },
      { amount: 100, contribution_date: "2026-04-15" },
    ];

    const result = calculateSavingsStreaksAndBadges({
      contributions,
      goals: [],
      today: FIXED_TODAY,
    });

    expect(result.currentStreak).toBe(3);
    expect(result.bestStreak).toBe(3);
    expect(result.savedToday).toBe(true);
  });

  it("keeps currentStreak active when consecutive days end yesterday", () => {
    const contributions: StreakContributionInput[] = [
      { amount: 100, contribution_date: "2026-04-13" },
      { amount: 100, contribution_date: "2026-04-14" },
    ];

    const result = calculateSavingsStreaksAndBadges({
      contributions,
      goals: [],
      today: FIXED_TODAY,
    });

    expect(result.currentStreak).toBe(2);
    expect(result.bestStreak).toBe(2);
    expect(result.savedToday).toBe(false);
  });

  it("resets currentStreak to 0 when a historical streak does not reach yesterday or today", () => {
    const contributions: StreakContributionInput[] = [
      { amount: 50, contribution_date: "2026-04-08" },
      { amount: 50, contribution_date: "2026-04-09" },
      { amount: 50, contribution_date: "2026-04-10" },
      { amount: 50, contribution_date: "2026-04-11" },
    ];

    const result = calculateSavingsStreaksAndBadges({
      contributions,
      goals: [],
      today: FIXED_TODAY,
    });

    expect(result.currentStreak).toBe(0);
    expect(result.bestStreak).toBe(4);
  });

  it("counts duplicate deposits on the same day as one active day", () => {
    const contributions: StreakContributionInput[] = [
      { amount: 150, contribution_date: "2026-04-15" },
      { amount: "250", contribution_date: "2026-04-15" },
    ];

    const result = calculateSavingsStreaksAndBadges({
      contributions,
      goals: [],
      today: FIXED_TODAY,
    });

    expect(result.activeDaysCount).toBe(1);
    expect(result.totalDeposits).toBe(2);
    expect(result.totalSaved).toBe(400);
    expect(result.currentStreak).toBe(1);
  });

  it("excludes future and invalid dates from active days and streaks", () => {
    const contributions: StreakContributionInput[] = [
      { amount: 100, contribution_date: "2026-04-16" },
      { amount: 100, contribution_date: "2026-02-30" },
    ];

    const result = calculateSavingsStreaksAndBadges({
      contributions,
      goals: [],
      today: FIXED_TODAY,
    });

    expect(result.activeDaysCount).toBe(0);
    expect(result.currentStreak).toBe(0);
    expect(result.bestStreak).toBe(0);
    expect(result.savedToday).toBe(false);
  });

  it("clamps negative amounts and defaults non-finite amounts to 0", () => {
    const contributions: StreakContributionInput[] = [
      { amount: -100, contribution_date: "2026-04-14" },
      { amount: "not-a-number", contribution_date: "2026-04-14" },
      { amount: Number.POSITIVE_INFINITY, contribution_date: "2026-04-15" },
      { amount: 250, contribution_date: "2026-04-15" },
    ];

    const result = calculateSavingsStreaksAndBadges({
      contributions,
      goals: [],
      today: FIXED_TODAY,
    });

    expect(result.totalSaved).toBe(250);
  });

  it("earns all milestone badges and counts completed goals by status or is_target_reached", () => {
    const contributions: StreakContributionInput[] = [
      { amount: 150, contribution_date: "2026-04-09" },
      { amount: 150, contribution_date: "2026-04-10" },
      { amount: 150, contribution_date: "2026-04-11" },
      { amount: 150, contribution_date: "2026-04-12" },
      { amount: 150, contribution_date: "2026-04-13" },
      { amount: 150, contribution_date: "2026-04-14" },
      { amount: 100, contribution_date: "2026-04-15" },
    ];

    const goals: StreakGoalInput[] = [
      { status: "completed", is_target_reached: false },
      { status: "active", is_target_reached: true },
      { status: "active", is_target_reached: false },
    ];

    const result = calculateSavingsStreaksAndBadges({
      contributions,
      goals,
      today: FIXED_TODAY,
    });

    expect(result.completedGoalsCount).toBe(2);
    expect(result.totalDeposits).toBe(7);
    expect(result.bestStreak).toBe(7);
    expect(result.totalSaved).toBe(1000);

    const badgeStatusById = Object.fromEntries(
      result.badges.map((badge) => [badge.id, badge.earned])
    );

    expect(badgeStatusById).toEqual({
      "first-step": true,
      "habit-builder": true,
      "steady-saver": true,
      "weekly-champion": true,
      "thousand-milestone": true,
      "goal-finisher": true,
    });
  });
});
