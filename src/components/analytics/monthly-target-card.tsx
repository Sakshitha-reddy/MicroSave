"use client";

import { useActionState, useId, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Pencil,
  Target,
  X,
} from "lucide-react";
import {
  updateMonthlySavingsTarget,
  type UpdateMonthlySavingsTargetActionState,
} from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type MonthlyTargetCardProps = {
  monthlyTarget: number | null;
  currentMonthTotal: number;
  hasProfileError?: boolean;
  hasContributionsError?: boolean;
};

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatInr(value: number): string {
  return inrFormatter.format(Number.isFinite(value) ? value : 0);
}

const initialState: UpdateMonthlySavingsTargetActionState = {
  status: "idle",
  message: "",
};

export function MonthlyTargetCard({
  monthlyTarget,
  currentMonthTotal,
  hasProfileError = false,
  hasContributionsError = false,
}: MonthlyTargetCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [state, formAction, isPending] = useActionState(
    updateMonthlySavingsTarget,
    initialState
  );

  const headingId = useId();
  const panelId = useId();
  const inputId = useId();
  const errorId = useId();
  const hintId = useId();

  const fieldError = state.fieldErrors?.monthlySavingsTarget?.[0];
  const safeCurrentTotal = Number.isFinite(currentMonthTotal)
    ? Math.max(currentMonthTotal, 0)
    : 0;

  let progressPercent = 0;
  let remainingAmount = 0;

  if (monthlyTarget !== null && Number.isFinite(monthlyTarget)) {
    if (monthlyTarget === 0) {
      progressPercent = 100;
      remainingAmount = 0;
    } else if (monthlyTarget > 0) {
      progressPercent = Math.min(
        Math.max((safeCurrentTotal / monthlyTarget) * 100, 0),
        100
      );
      remainingAmount = Math.max(monthlyTarget - safeCurrentTotal, 0);
    }
  }

  const roundedProgress = Math.round(progressPercent);

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5 shadow-sm"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
            <Target className="size-4" aria-hidden="true" />
          </div>
          <div>
            <h3
              id={headingId}
              className="text-base font-semibold text-[#14452F]"
            >
              Monthly Savings Target
            </h3>
            <p className="text-xs text-[#4D6B5C]">
              Track your monthly savings pace in ₹.
            </p>
          </div>
        </div>

        {!hasProfileError ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={isEditing}
            aria-controls={panelId}
            onClick={() => setIsEditing((prev) => !prev)}
            className="h-8 w-fit rounded-lg border-[#CFE0D5] bg-[#FAF7F0] px-3 text-xs font-medium text-[#14452F] hover:bg-[#E8F7EE]"
          >
            {isEditing ? (
              <>
                <X className="size-3.5" aria-hidden="true" />
                Close
              </>
            ) : (
              <>
                <Pencil className="size-3.5" aria-hidden="true" />
                {monthlyTarget === null ? "Set Target" : "Edit Target"}
              </>
            )}
          </Button>
        ) : null}
      </div>

      {!isEditing && state.status === "success" && state.message ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-3 flex items-start gap-2 rounded-lg border border-[#BFE3CD] bg-[#EBF7F0] px-3 py-2 text-xs text-[#14452F]"
        >
          <CheckCircle2
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{state.message}</span>
        </div>
      ) : null}

      {hasProfileError ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#E7C6C2] bg-[#FDF4F3] p-4 text-xs text-[#7A2E26]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              We couldn&apos;t load your monthly savings target right now
            </p>
            <p className="mt-0.5 text-[#8F3F36]">
              Please refresh the page in a moment to try again.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <div>
              <span className="text-xs text-[#597767]">Saved this month: </span>
              <span className="font-semibold text-[#14452F] tabular-nums">
                {hasContributionsError ? "—" : formatInr(safeCurrentTotal)}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#597767]">Target: </span>
              <span className="font-semibold text-[#1B5E3E] tabular-nums">
                {monthlyTarget === null
                  ? "No target set"
                  : formatInr(monthlyTarget)}
              </span>
            </div>
          </div>

          {monthlyTarget === null ? (
            <div className="rounded-xl border border-dashed border-[#D7E6DC] bg-[#FAF7F0]/70 px-4 py-3 text-xs text-[#4D6B5C]">
              No target set yet. Choose a monthly ₹ amount to see your progress
              bar here.
            </div>
          ) : hasContributionsError ? (
            <div
              role="alert"
              className="rounded-xl border border-[#E7C6C2] bg-[#FDF4F3] px-3.5 py-2.5 text-xs text-[#7A2E26]"
            >
              This month&apos;s deposit total is unavailable right now, so
              target progress cannot be calculated.
            </div>
          ) : (
            <div className="grid gap-1.5">
              <div
                role="progressbar"
                aria-label="Monthly savings target progress"
                aria-valuenow={roundedProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2.5 w-full overflow-hidden rounded-full bg-[#E3EFE8]"
              >
                <div
                  className="h-full rounded-full bg-[#1B5E3E] transition-all"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4D6B5C]">
                <span className="font-medium text-[#1B5E3E] tabular-nums">
                  {roundedProgress}% of monthly target
                </span>
                <span className="tabular-nums">
                  {monthlyTarget === 0
                    ? "Target of ₹0 reached"
                    : remainingAmount === 0
                      ? "Monthly target reached"
                      : `${formatInr(remainingAmount)} remaining`}
                </span>
              </div>
            </div>
          )}

          {isEditing ? (
            <div
              id={panelId}
              className="mt-1 grid gap-3 rounded-xl border border-[#DCE8DF] bg-[#FAF7F0]/70 p-4"
            >
              {state.status === "error" && (fieldError || state.message) ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-[#E7C6C2] bg-[#FDF4F3] px-2.5 py-2 text-xs text-[#7A2E26]"
                >
                  <AlertCircle
                    className="mt-0.5 size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{fieldError ?? state.message}</span>
                </div>
              ) : null}

              {state.status === "success" && state.message ? (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-start gap-2 rounded-lg border border-[#BFE3CD] bg-[#EBF7F0] px-2.5 py-2 text-xs text-[#14452F]"
                >
                  <CheckCircle2
                    className="mt-0.5 size-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{state.message}</span>
                </div>
              ) : null}

              <form action={formAction} noValidate className="grid gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor={inputId} className="text-xs text-[#14452F]">
                    Monthly target (₹)
                  </Label>
                  <Input
                    key={monthlyTarget ?? "empty"}
                    id={inputId}
                    name="monthlySavingsTarget"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max="10000000"
                    step="0.01"
                    placeholder="e.g. 1500"
                    defaultValue={
                      monthlyTarget !== null ? String(monthlyTarget) : ""
                    }
                    disabled={isPending}
                    aria-invalid={Boolean(fieldError)}
                    aria-describedby={
                      fieldError ? `${errorId} ${hintId}` : hintId
                    }
                    className="h-9 border-[#CFE0D5] bg-white text-sm text-[#12261D] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
                  />
                  <p id={hintId} className="text-[11px] text-[#597767]">
                    Enter an amount between ₹0 and ₹1,00,00,000, or leave blank
                    to clear.
                  </p>
                  {fieldError ? (
                    <p id={errorId} className="text-[11px] text-[#A3362B]">
                      {fieldError}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => setIsEditing(false)}
                    className="h-8 rounded-lg border-[#CFE0D5] bg-white px-3 text-xs text-[#14452F] hover:bg-[#E8F7EE]"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPending}
                    className="h-8 rounded-lg bg-[#14452F] px-3 text-xs font-medium text-[#FAF7F0] hover:bg-[#1B5E3E]"
                  >
                    {isPending ? (
                      <>
                        <Loader2
                          className="size-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        Saving...
                      </>
                    ) : (
                      "Save Target"
                    )}
                  </Button>
                </div>
              </form>

              {monthlyTarget !== null ? (
                <form
                  action={formAction}
                  className="flex justify-end border-t border-[#E6EFE9] pt-2.5"
                >
                  <input type="hidden" name="monthlySavingsTarget" value="" />
                  <Button
                    type="submit"
                    variant="ghost"
                    size="sm"
                    disabled={isPending}
                    className="h-7 px-2 text-xs text-[#7A2E26] hover:bg-[#FDF4F3] hover:text-[#7A2E26]"
                  >
                    Clear target
                  </Button>
                </form>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
