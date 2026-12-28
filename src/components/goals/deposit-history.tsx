"use client";

import { useId, useMemo, useState } from "react";
import { Download, FilterX, History } from "lucide-react";
import { DeleteDepositButton } from "@/components/goals/delete-deposit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buildDepositsCsv } from "@/lib/goals/csv";

export type DepositHistoryContribution = {
  id: string;
  goal_id: string;
  amount: number | string;
  contribution_date: string;
  note: string | null;
  created_at: string;
  savings_goals: { name: string } | { name: string }[] | null;
};

export type DepositHistoryGoal = {
  id: string;
  name: string;
  status: string;
};

type DepositHistoryProps = {
  contributions: DepositHistoryContribution[];
  goals: DepositHistoryGoal[];
};

const DEFAULT_RECENT_LIMIT = 20;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const indianDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function toFiniteNumber(value: number | string | null | undefined): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatInr(value: number | string | null | undefined): string {
  return inrFormatter.format(toFiniteNumber(value));
}

function formatIndianDate(dateValue: string): string {
  const parts = dateValue.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) {
    return dateValue;
  }
  const [year, month, day] = parts;
  return indianDateFormatter.format(new Date(Date.UTC(year, month - 1, day)));
}

function getContributionGoalName(
  relation: DepositHistoryContribution["savings_goals"]
): string {
  if (Array.isArray(relation)) {
    return relation[0]?.name ?? "Savings goal";
  }
  return relation?.name ?? "Savings goal";
}

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function DepositHistory({ contributions, goals }: DepositHistoryProps) {
  const [selectedGoalId, setSelectedGoalId] = useState<string>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const goalSelectId = useId();
  const fromDateId = useId();
  const toDateId = useId();

  const goalOptions = useMemo(() => {
    const goalIdsWithDeposits = new Set(contributions.map((c) => c.goal_id));
    const options: DepositHistoryGoal[] = [];
    const seenIds = new Set<string>();

    for (const goal of goals) {
      if (goal.status !== "archived" || goalIdsWithDeposits.has(goal.id)) {
        options.push(goal);
        seenIds.add(goal.id);
      }
    }

    for (const contribution of contributions) {
      if (!seenIds.has(contribution.goal_id)) {
        options.push({
          id: contribution.goal_id,
          name: getContributionGoalName(contribution.savings_goals),
          status: "archived",
        });
        seenIds.add(contribution.goal_id);
      }
    }

    return options;
  }, [contributions, goals]);

  const validStartDate = ISO_DATE_PATTERN.test(startDate) ? startDate : "";
  const validEndDate = ISO_DATE_PATTERN.test(endDate) ? endDate : "";
  const hasAnyFilterInput =
    selectedGoalId !== "all" || startDate !== "" || endDate !== "";
  const hasActiveFilterCriteria =
    selectedGoalId !== "all" || validStartDate !== "" || validEndDate !== "";

  const filteredContributions = useMemo(() => {
    return contributions.filter((contribution) => {
      if (selectedGoalId !== "all" && contribution.goal_id !== selectedGoalId) {
        return false;
      }
      if (validStartDate && contribution.contribution_date < validStartDate) {
        return false;
      }
      if (validEndDate && contribution.contribution_date > validEndDate) {
        return false;
      }
      return true;
    });
  }, [contributions, selectedGoalId, validStartDate, validEndDate]);

  const displayedContributions = useMemo(() => {
    if (hasActiveFilterCriteria) {
      return filteredContributions;
    }
    return filteredContributions.slice(0, DEFAULT_RECENT_LIMIT);
  }, [filteredContributions, hasActiveFilterCriteria]);

  function handleClearFilters() {
    setSelectedGoalId("all");
    setStartDate("");
    setEndDate("");
  }

  function handleExportCsv() {
    if (displayedContributions.length === 0) {
      return;
    }

    const csvContent = buildDepositsCsv(
      displayedContributions.map((contribution) => ({
        date: contribution.contribution_date,
        goalName: getContributionGoalName(contribution.savings_goals),
        amount: contribution.amount,
        note: contribution.note,
      }))
    );

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `microsave-deposits-${getLocalTodayIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  if (contributions.length === 0) {
    return (
      <div className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-8 text-center shadow-sm">
        <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
          <History className="size-5" aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-[#14452F]">
          No deposits recorded yet.
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4D6B5C]">
          Once you add a deposit to an active savings goal, your contribution
          history will appear here.
        </p>
      </div>
    );
  }

  const countLabel = hasActiveFilterCriteria
    ? `Showing ${filteredContributions.length} matching ${filteredContributions.length === 1 ? "deposit" : "deposits"}`
    : contributions.length > DEFAULT_RECENT_LIMIT
      ? `Showing ${displayedContributions.length} of ${contributions.length} deposits`
      : `Showing ${displayedContributions.length} ${displayedContributions.length === 1 ? "deposit" : "deposits"}`;

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
          <div className="grid gap-1.5">
            <Label htmlFor={goalSelectId} className="text-xs text-[#14452F]">
              Savings goal
            </Label>
            <select
              id={goalSelectId}
              value={selectedGoalId}
              onChange={(event) => setSelectedGoalId(event.target.value)}
              className="h-8 w-full min-w-0 rounded-lg border border-[#CFE0D5] bg-white px-2.5 text-xs text-[#12261D] transition-colors outline-none focus-visible:border-[#1B5E3E] focus-visible:ring-3 focus-visible:ring-[#1B5E3E]/20"
            >
              <option value="all">All savings goals</option>
              {goalOptions.map((goal) => (
                <option key={goal.id} value={goal.id}>
                  {goal.status === "archived"
                    ? `${goal.name} (Archived)`
                    : goal.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={fromDateId} className="text-xs text-[#14452F]">
              From date
            </Label>
            <Input
              id={fromDateId}
              type="date"
              value={startDate}
              max={validEndDate || undefined}
              onChange={(event) => setStartDate(event.target.value)}
              className="h-8 border-[#CFE0D5] bg-white text-xs text-[#12261D] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={toDateId} className="text-xs text-[#14452F]">
              To date
            </Label>
            <Input
              id={toDateId}
              type="date"
              value={endDate}
              min={validStartDate || undefined}
              onChange={(event) => setEndDate(event.target.value)}
              className="h-8 border-[#CFE0D5] bg-white text-xs text-[#12261D] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasAnyFilterInput ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClearFilters}
                className="h-8 rounded-full border-[#CFE0D5] bg-[#FAF7F0] px-3 text-xs font-medium text-[#14452F] hover:bg-[#E8F7EE]"
              >
                <FilterX className="size-3.5" aria-hidden="true" />
                <span>Clear filters</span>
              </Button>
            ) : null}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={displayedContributions.length === 0}
              aria-label={`Export ${displayedContributions.length} displayed ${displayedContributions.length === 1 ? "deposit" : "deposits"} as CSV`}
              className="h-8 rounded-full border-[#1B5E3E]/30 bg-[#EBF7F0] px-3 text-xs font-medium text-[#14452F] hover:border-[#1B5E3E]/50 hover:bg-[#D9F2E4] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8F0EB] pt-2.5">
          <p
            role="status"
            aria-live="polite"
            className="text-xs font-medium text-[#2A5D43]"
          >
            {countLabel}
          </p>
          {!hasActiveFilterCriteria &&
          contributions.length > DEFAULT_RECENT_LIMIT ? (
            <p className="text-[11px] text-[#597767]">
              Apply a goal or date filter to search older deposits.
            </p>
          ) : null}
        </div>
      </div>

      {displayedContributions.length === 0 ? (
        <div className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-8 text-center shadow-sm">
          <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
            <History className="size-5" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#14452F]">
            No deposits match your filters.
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4D6B5C]">
            Try choosing a different savings goal or widening your date range.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClearFilters}
            className="mt-4 rounded-full border-[#CFE0D5] bg-[#FAF7F0] px-4 text-xs font-medium text-[#14452F] hover:bg-[#E8F7EE]"
          >
            <FilterX className="size-3.5" aria-hidden="true" />
            <span>Clear filters</span>
          </Button>
        </div>
      ) : (
        <div className="divide-y divide-[#E8F0EB] rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] shadow-sm">
          {displayedContributions.map((contribution) => {
            const goalName = getContributionGoalName(
              contribution.savings_goals
            );
            const formattedAmount = formatInr(contribution.amount);

            return (
              <div
                key={contribution.id}
                className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex items-start gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#1B5E3E]">
                    <History className="size-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#14452F]">
                      {goalName}
                    </p>
                    <p className="text-xs text-[#597767]">
                      {formatIndianDate(contribution.contribution_date)}
                    </p>
                    {contribution.note ? (
                      <p className="mt-1 text-xs text-[#4D6B5C]">
                        {contribution.note}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <p className="text-sm font-semibold text-[#14452F] sm:text-right">
                    +{formattedAmount}
                  </p>
                  <DeleteDepositButton
                    contributionId={contribution.id}
                    goalName={goalName}
                    formattedAmount={formattedAmount}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
