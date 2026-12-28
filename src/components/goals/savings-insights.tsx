import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type {
  SavingsInsight,
  SavingsInsightCategory,
  SavingsInsightTone,
} from "@/lib/goals/insights";

type SavingsInsightsProps = {
  insights: readonly SavingsInsight[];
  hasSavingsError?: boolean;
  hasContributionsError?: boolean;
  hasProfileError?: boolean;
};

function getToneMeta(tone: SavingsInsightTone): {
  label: string;
  badgeClassName: string;
  cardClassName: string;
  iconBgClassName: string;
  Icon: typeof CheckCircle2;
} {
  switch (tone) {
    case "positive":
      return {
        label: "On track",
        badgeClassName: "border-[#B4DFC7] bg-[#D9F2E4] text-[#14452F]",
        cardClassName: "border-[#C8E4D3] bg-[#F2F9F5]/80",
        iconBgClassName: "bg-[#D9F2E4] text-[#14452F]",
        Icon: CheckCircle2,
      };
    case "attention":
      return {
        label: "Helpful nudge",
        badgeClassName: "border-[#EAD39C] bg-[#FDF3D7] text-[#6B4E16]",
        cardClassName: "border-[#E5DEC9] bg-[#FAF7F0]",
        iconBgClassName: "bg-[#FDF3D7] text-[#6B4E16]",
        Icon: TrendingUp,
      };
    case "tip":
      return {
        label: "Tip",
        badgeClassName: "border-[#D7E6DC] bg-white text-[#2A5D43]",
        cardClassName: "border-[#DCE8DF] bg-[#FFFDF8]",
        iconBgClassName: "bg-[#E8F7EE] text-[#1B5E3E]",
        Icon: Lightbulb,
      };
  }
}

function getCategoryLabel(category: SavingsInsightCategory): string {
  switch (category) {
    case "target":
      return "Monthly target";
    case "goal":
      return "Savings goal";
    case "momentum":
      return "Momentum";
    case "habit":
      return "Saving habit";
  }
}

export function SavingsInsights({
  insights,
  hasSavingsError = false,
  hasContributionsError = false,
  hasProfileError = false,
}: SavingsInsightsProps) {
  const hasAnyDataError =
    hasSavingsError || hasContributionsError || hasProfileError;

  return (
    <section
      id="savings-insights"
      aria-labelledby="savings-insights-heading"
      className="grid gap-4"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="savings-insights-heading"
            className="text-xl font-semibold tracking-tight text-[#14452F]"
          >
            Savings Recommendations &amp; Smart Insights
          </h2>
          <p className="text-sm text-[#4D6B5C]">
            Gentle, personalized takeaways based on your goals and recent
            deposits.
          </p>
        </div>
        {!hasAnyDataError && insights.length > 0 ? (
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#D7E6DC] bg-[#F2F9F5] px-3 py-1 text-xs font-medium text-[#2A5D43]">
            <Sparkles className="size-3.5" aria-hidden="true" />
            <span>
              {insights.length} {insights.length === 1 ? "insight" : "insights"}
            </span>
          </span>
        ) : null}
      </div>

      {hasAnyDataError ? (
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
              We couldn&apos;t generate your savings insights right now
            </h3>
            <p className="mt-1 text-sm text-[#8F3F36]">
              Some of your savings data is temporarily unavailable. Please
              refresh the page in a moment to try again.
            </p>
          </div>
        </div>
      ) : insights.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-6 text-center shadow-sm">
          <div className="mx-auto flex size-10 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
            <Lightbulb className="size-5" aria-hidden="true" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-[#14452F]">
            No new recommendations right now
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-[#4D6B5C]">
            As you add goals and record deposits, helpful insights tailored to
            your pace will appear here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {insights.map((insight) => {
            const toneMeta = getToneMeta(insight.tone);
            const ToneIcon = toneMeta.Icon;

            return (
              <article
                key={insight.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 shadow-sm ${toneMeta.cardClassName}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${toneMeta.iconBgClassName}`}
                      >
                        <ToneIcon className="size-4" aria-hidden="true" />
                      </div>
                      <span className="text-[11px] font-medium tracking-wide text-[#597767] uppercase">
                        {getCategoryLabel(insight.category)}
                      </span>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${toneMeta.badgeClassName}`}
                    >
                      {toneMeta.label}
                    </span>
                  </div>

                  <h3 className="mt-3.5 text-base font-semibold text-[#14452F]">
                    {insight.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4D6B5C]">
                    {insight.description}
                  </p>
                </div>

                {insight.ctaLabel && insight.href ? (
                  <div className="mt-4 border-t border-[#E3ECE6] pt-3">
                    <a
                      href={insight.href}
                      className="inline-flex items-center gap-1.5 rounded-md text-xs font-semibold text-[#14452F] transition-colors hover:text-[#1B5E3E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14452F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F0]"
                    >
                      <span>{insight.ctaLabel}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </a>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
