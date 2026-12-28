import {
  AlertCircle,
  Award,
  CheckCircle2,
  Flame,
  Lock,
  Trophy,
} from "lucide-react";
import type { SavingsStreaksAndBadgesSummary } from "@/lib/goals/streaks";

type StreaksAndBadgesProps = {
  summary: SavingsStreaksAndBadgesSummary;
  hasContributionsError?: boolean;
};

function formatDayCount(count: number): string {
  return `${count} ${count === 1 ? "day" : "days"}`;
}

export function StreaksAndBadges({
  summary,
  hasContributionsError = false,
}: StreaksAndBadgesProps) {
  const earnedCount = summary.badges.filter((badge) => badge.earned).length;

  return (
    <section
      id="streaks-and-milestones"
      aria-labelledby="streaks-and-milestones-heading"
      className="grid gap-4"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="streaks-and-milestones-heading"
            className="text-xl font-semibold tracking-tight text-[#14452F]"
          >
            Streaks &amp; Milestones
          </h2>
          <p className="text-sm text-[#4D6B5C]">
            Build daily saving consistency and unlock milestone badges.
          </p>
        </div>
        {!hasContributionsError ? (
          <span className="inline-flex w-fit items-center rounded-full border border-[#D7E6DC] bg-[#F2F9F5] px-3 py-1 text-xs font-medium text-[#2A5D43]">
            {earnedCount} of {summary.badges.length} badges earned
          </span>
        ) : null}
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
              We couldn&apos;t load your savings streaks right now
            </h3>
            <p className="mt-1 text-sm text-[#8F3F36]">
              Please refresh the page in a moment to try again.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#C8E4D3] bg-[#EBF7F0] p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#22523B]">
                  Current Streak
                </p>
                <div className="flex size-9 items-center justify-center rounded-xl bg-[#14452F] text-[#E8F7EE]">
                  <Flame className="size-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-[#14452F] tabular-nums">
                {formatDayCount(summary.currentStreak)}
              </p>
              <p className="mt-1.5 text-xs text-[#476657]">
                {summary.currentStreak === 0
                  ? "Record a deposit today to start a new streak."
                  : summary.savedToday
                    ? "Great job! You recorded a deposit today."
                    : "Save today to keep your streak going."}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5DEC9] bg-[#F6F0E2] p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#4A4330]">
                  Best Streak
                </p>
                <div className="flex size-9 items-center justify-center rounded-xl bg-[#276749] text-[#FAF7F0]">
                  <Trophy className="size-4" aria-hidden="true" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-[#1E3B2B] tabular-nums">
                {formatDayCount(summary.bestStreak)}
              </p>
              <p className="mt-1.5 text-xs text-[#6B624B]">
                {summary.activeDaysCount === 0
                  ? "Your longest run of consecutive saving days will appear here."
                  : `Across ${summary.activeDaysCount} active saving ${summary.activeDaysCount === 1 ? "day" : "days"}.`}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
                <Award className="size-4" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#14452F]">
                  Milestone Badges
                </h3>
                <p className="text-xs text-[#4D6B5C]">
                  Unlocked automatically from your recorded deposits and goals.
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {summary.badges.map((badge) => (
                <article
                  key={badge.id}
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    badge.earned
                      ? "border-[#B4DFC7] bg-[#F2F9F5]"
                      : "border-[#E3ECE6] bg-[#FAF7F0]/70"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-semibold text-[#14452F]">
                        {badge.title}
                      </h4>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          badge.earned
                            ? "border-[#B4DFC7] bg-[#D9F2E4] text-[#14452F]"
                            : "border-[#D7E6DC] bg-white text-[#597767]"
                        }`}
                      >
                        {badge.earned ? (
                          <>
                            <CheckCircle2
                              className="size-3"
                              aria-hidden="true"
                            />
                            <span>Earned</span>
                          </>
                        ) : (
                          <>
                            <Lock className="size-3" aria-hidden="true" />
                            <span>Locked</span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#4D6B5C]">
                      {badge.description}
                    </p>
                  </div>

                  {!badge.earned ? (
                    <p className="mt-3 text-[11px] font-medium text-[#2A5D43] tabular-nums">
                      Progress: {badge.progressLabel}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
