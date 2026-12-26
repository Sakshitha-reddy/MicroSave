"use client";

import {
  BarChart3,
  Coins,
  Minus,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { SavingsAnalyticsSummary } from "@/lib/analytics/savings";

type SavingsAnalyticsProps = {
  analytics: SavingsAnalyticsSummary;
  monthlyTarget?: number | null;
};

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const compactInrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

function formatInr(value: number): string {
  return inrFormatter.format(Number.isFinite(value) ? value : 0);
}

function formatCompactInr(value: number): string {
  if (!Number.isFinite(value) || value === 0) {
    return "₹0";
  }
  return compactInrFormatter.format(value);
}

const monthlyChartConfig = {
  totalAmount: {
    label: "Saved",
    color: "#1B5E3E",
  },
} satisfies ChartConfig;

export function SavingsAnalytics({
  analytics,
  monthlyTarget,
}: SavingsAnalyticsProps) {
  const {
    totalAmount,
    totalContributionCount,
    currentMonthContributionCount,
    averageContributionAmount,
    monthlyTrend,
    bestMonth,
    monthOverMonth,
    goalBreakdown,
    categoryBreakdown,
  } = analytics;

  const hasContributions = totalContributionCount > 0;
  const hasValidMonthlyTarget =
    typeof monthlyTarget === "number" &&
    Number.isFinite(monthlyTarget) &&
    monthlyTarget > 0;

  const renderMoMBadge = () => {
    if (monthOverMonth.percentChange === null) {
      if (monthOverMonth.currentMonthTotal > 0) {
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-[#B4DFC7] bg-[#D9F2E4] px-2.5 py-0.5 text-xs font-medium text-[#14452F]">
            <TrendingUp className="size-3.5" aria-hidden="true" />
            New savings
          </span>
        );
      }

      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#D7E6DC] bg-[#F2F6F4] px-2.5 py-0.5 text-xs font-medium text-[#4D6B5C]">
          <Minus className="size-3.5" aria-hidden="true" />
          No deposits this month
        </span>
      );
    }

    if (monthOverMonth.direction === "up") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#B4DFC7] bg-[#D9F2E4] px-2.5 py-0.5 text-xs font-medium text-[#14452F]">
          <TrendingUp className="size-3.5" aria-hidden="true" />
          +{formatInr(monthOverMonth.amountChange)} (+
          {monthOverMonth.percentChange}%)
        </span>
      );
    }

    if (monthOverMonth.direction === "down") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#EAD39C] bg-[#FDF3D7] px-2.5 py-0.5 text-xs font-medium text-[#6B4E16]">
          <TrendingDown className="size-3.5" aria-hidden="true" />
          {formatInr(monthOverMonth.amountChange)} ({monthOverMonth.percentChange}
          %)
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#D7E6DC] bg-[#F2F6F4] px-2.5 py-0.5 text-xs font-medium text-[#4D6B5C]">
        <Minus className="size-3.5" aria-hidden="true" />
        No change (0%)
      </span>
    );
  };

  return (
    <section
      id="savings-analytics"
      aria-labelledby="savings-analytics-heading"
      className="grid gap-4"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="savings-analytics-heading"
            className="text-xl font-semibold tracking-tight text-[#14452F]"
          >
            Savings Analytics
          </h2>
          <p className="text-sm text-[#4D6B5C]">
            Monthly momentum, goal &amp; category breakdown, and deposit habits in ₹.
          </p>
        </div>
        <span className="inline-flex w-fit items-center rounded-full border border-[#D7E6DC] bg-[#F2F9F5] px-3 py-1 text-xs font-medium text-[#2A5D43]">
          Last 6 months
        </span>
      </div>

      {/* Top KPI row: This Month's Savings + Contribution Summary */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#C8E4D3] bg-[#EBF7F0] p-5 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#22523B]">
                This Month&apos;s Savings
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-[#14452F]">
                {formatInr(monthOverMonth.currentMonthTotal)}
              </p>
            </div>
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#14452F] text-[#E8F7EE]">
              <TrendingUp className="size-4" aria-hidden="true" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#C8E4D3]/80 pt-3">
            {renderMoMBadge()}
            <span className="text-xs text-[#476657]">
              Previous month: {formatInr(monthOverMonth.previousMonthTotal)}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5DEC9] bg-[#F6F0E2] p-5 shadow-sm transition-shadow hover:shadow-md">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#4A4330]">
                Contribution Summary
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-[#1E3B2B]">
                {totalContributionCount}{" "}
                <span className="text-base font-semibold text-[#4A4330]">
                  {totalContributionCount === 1 ? "deposit" : "deposits"}
                </span>
              </p>
            </div>
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#276749] text-[#FAF7F0]">
              <Coins className="size-4" aria-hidden="true" />
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-[#E5DEC9] pt-3 text-xs">
            <div>
              <dt className="text-[#6B624B]">This month</dt>
              <dd className="mt-0.5 font-semibold text-[#1E3B2B]">
                {currentMonthContributionCount}{" "}
                {currentMonthContributionCount === 1 ? "deposit" : "deposits"}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B624B]">Average deposit</dt>
              <dd className="mt-0.5 font-semibold text-[#1E3B2B]">
                {formatInr(averageContributionAmount)}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B624B]">Best month (6m)</dt>
              <dd className="mt-0.5 font-semibold text-[#1E3B2B]">
                {bestMonth
                  ? `${bestMonth.label} (${formatInr(bestMonth.totalAmount)})`
                  : "No deposits yet"}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B624B]">Total recorded</dt>
              <dd className="mt-0.5 font-semibold text-[#1E3B2B]">
                {formatInr(totalAmount)}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Main charts & breakdown row */}
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5 shadow-sm lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#14452F]">
                Monthly Savings Trend
              </h3>
              <p className="text-xs text-[#4D6B5C]">
                Total ₹ deposited per calendar month
              </p>
            </div>
            <div className="flex items-center gap-2">
              {hasValidMonthlyTarget ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EAD39C] bg-[#FDF3D7]/70 px-2.5 py-0.5 text-[11px] font-medium text-[#6B4E16]">
                  <span
                    className="inline-block w-3 border-t-2 border-dashed border-[#D97706]"
                    aria-hidden="true"
                  />
                  Target {formatInr(monthlyTarget)}
                </span>
              ) : null}
              <div className="flex size-8 items-center justify-center rounded-lg bg-[#E8F7EE] text-[#1B5E3E]">
                <BarChart3 className="size-4" aria-hidden="true" />
              </div>
            </div>
          </div>

          {!hasContributions ? (
            <div className="mt-6 flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[#D7E6DC] bg-[#FAF7F0]/60 px-4 text-center">
              <p className="text-sm font-medium text-[#14452F]">
                No savings history yet
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#4D6B5C]">
                Record your first deposit on an active goal to see your 6-month
                savings trend here.
              </p>
            </div>
          ) : (
            <ChartContainer
              config={monthlyChartConfig}
              className="mt-4 h-60 w-full aspect-auto"
            >
              <BarChart
                data={monthlyTrend}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                accessibilityLayer
              >
                <CartesianGrid
                  vertical={false}
                  stroke="#E3EFE8"
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="shortLabel"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tick={{ fill: "#4D6B5C", fontSize: 12 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(value) => formatCompactInr(Number(value))}
                  tick={{ fill: "#4D6B5C", fontSize: 11 }}
                />
                <ChartTooltip
                  cursor={{ fill: "#EBF7F0" }}
                  content={
                    <ChartTooltipContent
                      className="border-[#DCE8DF] bg-[#FFFDF8] text-[#12261D]"
                      labelFormatter={(_, payload) => {
                        const point = payload?.[0]?.payload as
                          | { label?: string; contributionCount?: number }
                          | undefined;
                        if (!point?.label) {
                          return "";
                        }
                        const count = point.contributionCount ?? 0;
                        return `${point.label} · ${count} ${count === 1 ? "deposit" : "deposits"}`;
                      }}
                      formatter={(value) => (
                        <div className="flex flex-1 items-center justify-between gap-4">
                          <span className="text-[#4D6B5C]">Saved</span>
                          <span className="font-mono font-semibold text-[#14452F] tabular-nums">
                            {formatInr(
                              typeof value === "number"
                                ? value
                                : Number(value ?? 0)
                            )}
                          </span>
                        </div>
                      )}
                    />
                  }
                />
                <Bar
                  dataKey="totalAmount"
                  fill="var(--color-totalAmount)"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
                {hasValidMonthlyTarget ? (
                  <ReferenceLine
                    y={monthlyTarget}
                    stroke="#D97706"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                    ifOverflow="extendDomain"
                    label={{
                      value: `Target ${formatCompactInr(monthlyTarget)}`,
                      position: "insideTopRight",
                      fill: "#92400E",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  />
                ) : null}
              </BarChart>
            </ChartContainer>
          )}
        </div>

        <div className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5 shadow-sm lg:col-span-2">
          <Tabs defaultValue="goal" className="gap-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#14452F]">
                  Savings Breakdown
                </h3>
                <p className="text-xs text-[#4D6B5C]">
                  Contribution share by goal or category
                </p>
              </div>
              <div className="flex items-center gap-2">
                <TabsList className="h-8 border border-[#DCE8DF] bg-[#F2F9F5] p-0.5">
                  <TabsTrigger
                    value="goal"
                    className="rounded-md px-2.5 text-xs text-[#4D6B5C] data-active:bg-[#FFFDF8] data-active:text-[#14452F]"
                  >
                    By Goal
                  </TabsTrigger>
                  <TabsTrigger
                    value="category"
                    className="rounded-md px-2.5 text-xs text-[#4D6B5C] data-active:bg-[#FFFDF8] data-active:text-[#14452F]"
                  >
                    By Category
                  </TabsTrigger>
                </TabsList>
                <div className="flex size-8 items-center justify-center rounded-lg bg-[#E8F7EE] text-[#1B5E3E]">
                  <Target className="size-4" aria-hidden="true" />
                </div>
              </div>
            </div>

            <TabsContent value="goal">
              {goalBreakdown.length === 0 ? (
                <div className="mt-2 flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[#D7E6DC] bg-[#FAF7F0]/60 px-4 text-center">
                  <p className="text-sm font-medium text-[#14452F]">
                    No goal contributions yet
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#4D6B5C]">
                    Once you add deposits, each goal&apos;s share of your total
                    savings will appear here.
                  </p>
                </div>
              ) : (
                <ul className="grid gap-3.5">
                  {goalBreakdown.map((goal) => {
                    const clampedShare = Math.min(
                      Math.max(goal.sharePercent, 0),
                      100
                    );
                    return (
                      <li key={goal.goalId} className="grid gap-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="truncate font-semibold text-[#14452F]">
                            {goal.goalName}
                          </span>
                          <span className="shrink-0 font-medium text-[#1B5E3E] tabular-nums">
                            {formatInr(goal.totalAmount)} ({goal.sharePercent}%)
                          </span>
                        </div>

                        <div
                          role="progressbar"
                          aria-label={`${goal.goalName} share of total savings`}
                          aria-valuenow={Math.round(clampedShare)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="h-2 w-full overflow-hidden rounded-full bg-[#E3EFE8]"
                        >
                          <div
                            className="h-full rounded-full bg-[#1B5E3E]"
                            style={{ width: `${clampedShare}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-[#597767]">
                          <span className="capitalize">
                            {goal.category ?? "other"}
                            {goal.status === "archived" ? " · archived" : ""}
                          </span>
                          <span>
                            {goal.contributionCount}{" "}
                            {goal.contributionCount === 1
                              ? "deposit"
                              : "deposits"}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="category">
              {categoryBreakdown.length === 0 ? (
                <div className="mt-2 flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-[#D7E6DC] bg-[#FAF7F0]/60 px-4 text-center">
                  <p className="text-sm font-medium text-[#14452F]">
                    No category contributions yet
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#4D6B5C]">
                    Once you add deposits, your savings breakdown by category
                    will appear here.
                  </p>
                </div>
              ) : (
                <ul className="grid gap-3.5">
                  {categoryBreakdown.map((entry) => {
                    const clampedShare = Math.min(
                      Math.max(entry.sharePercent, 0),
                      100
                    );
                    return (
                      <li key={entry.category} className="grid gap-1.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="truncate font-semibold capitalize text-[#14452F]">
                            {entry.category}
                          </span>
                          <span className="shrink-0 font-medium text-[#1B5E3E] tabular-nums">
                            {formatInr(entry.totalAmount)} ({entry.sharePercent}
                            %)
                          </span>
                        </div>

                        <div
                          role="progressbar"
                          aria-label={`${entry.category} share of total savings`}
                          aria-valuenow={Math.round(clampedShare)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="h-2 w-full overflow-hidden rounded-full bg-[#E3EFE8]"
                        >
                          <div
                            className="h-full rounded-full bg-[#1B5E3E]"
                            style={{ width: `${clampedShare}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-[#597767]">
                          <span>
                            {entry.goalCount}{" "}
                            {entry.goalCount === 1 ? "goal" : "goals"}
                          </span>
                          <span>
                            {entry.contributionCount}{" "}
                            {entry.contributionCount === 1
                              ? "deposit"
                              : "deposits"}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </section>
  );
}
