"use client";

import { useActionState, useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2, Loader2, PlusCircle } from "lucide-react";
import {
  createSavingsGoal,
  type CreateGoalActionState,
} from "@/app/goals/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CATEGORY_OPTIONS = [
  { value: "emergency", label: "Emergency Fund" },
  { value: "education", label: "Education" },
  { value: "healthcare", label: "Healthcare" },
  { value: "housing", label: "Housing" },
  { value: "livelihood", label: "Livelihood" },
  { value: "household", label: "Household" },
  { value: "other", label: "Other" },
] as const;

const initialState: CreateGoalActionState = {
  status: "idle",
  message: "",
};

export function CreateGoalForm() {
  const [state, formAction, isPending] = useActionState(
    createSavingsGoal,
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
    }
  }, [state.status]);

  const nameError = state.fieldErrors?.name?.[0];
  const targetAmountError = state.fieldErrors?.targetAmount?.[0];
  const categoryError = state.fieldErrors?.category?.[0];
  const targetDateError = state.fieldErrors?.targetDate?.[0];
  const descriptionError = state.fieldErrors?.description?.[0];

  return (
    <div className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-center gap-2.5">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
          <PlusCircle className="size-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-[#14452F]">
            Create Savings Goal
          </h3>
          <p className="text-xs text-[#4D6B5C]">
            Set a new target in Indian Rupees (₹) to start tracking progress.
          </p>
        </div>
      </div>

      <form ref={formRef} action={formAction} noValidate className="grid gap-4">
        {state.status === "error" && state.message ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#E7C6C2] bg-[#FDF4F3] px-3.5 py-2.5 text-sm text-[#7A2E26]"
          >
            <AlertCircle
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <span>{state.message}</span>
          </div>
        ) : null}

        {state.status === "success" && state.message ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2 rounded-xl border border-[#BFE3CD] bg-[#EBF7F0] px-3.5 py-2.5 text-sm text-[#14452F]"
          >
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <span>{state.message}</span>
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="goal-name" className="text-[#14452F]">
              Goal name
            </Label>
            <Input
              id="goal-name"
              name="name"
              type="text"
              placeholder="e.g., Emergency Cushion"
              required
              maxLength={100}
              disabled={isPending}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? "goal-name-error" : undefined}
              className="h-9 border-[#CFE0D5] bg-white text-[#12261D] placeholder:text-[#789284] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
            />
            {nameError ? (
              <p id="goal-name-error" className="text-xs text-[#A3362B]">
                {nameError}
              </p>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="goal-target-amount" className="text-[#14452F]">
              Target amount (₹)
            </Label>
            <Input
              id="goal-target-amount"
              name="targetAmount"
              type="number"
              inputMode="decimal"
              placeholder="e.g., 5000"
              required
              min="0.01"
              max="10000000"
              step="0.01"
              disabled={isPending}
              aria-invalid={Boolean(targetAmountError)}
              aria-describedby={
                targetAmountError ? "goal-target-amount-error" : undefined
              }
              className="h-9 border-[#CFE0D5] bg-white text-[#12261D] placeholder:text-[#789284] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
            />
            {targetAmountError ? (
              <p
                id="goal-target-amount-error"
                className="text-xs text-[#A3362B]"
              >
                {targetAmountError}
              </p>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="goal-category" className="text-[#14452F]">
              Category
            </Label>
            <select
              id="goal-category"
              name="category"
              defaultValue="other"
              disabled={isPending}
              aria-invalid={Boolean(categoryError)}
              aria-describedby={
                categoryError ? "goal-category-error" : undefined
              }
              className="h-9 w-full rounded-lg border border-[#CFE0D5] bg-white px-2.5 text-sm text-[#12261D] transition-colors outline-none focus-visible:border-[#1B5E3E] focus-visible:ring-3 focus-visible:ring-[#1B5E3E]/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive"
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {categoryError ? (
              <p id="goal-category-error" className="text-xs text-[#A3362B]">
                {categoryError}
              </p>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="goal-target-date" className="text-[#14452F]">
              Target date <span className="text-[#698576]">(optional)</span>
            </Label>
            <Input
              id="goal-target-date"
              name="targetDate"
              type="date"
              disabled={isPending}
              aria-invalid={Boolean(targetDateError)}
              aria-describedby={
                targetDateError ? "goal-target-date-error" : undefined
              }
              className="h-9 border-[#CFE0D5] bg-white text-[#12261D] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
            />
            {targetDateError ? (
              <p id="goal-target-date-error" className="text-xs text-[#A3362B]">
                {targetDateError}
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="goal-description" className="text-[#14452F]">
            Description <span className="text-[#698576]">(optional)</span>
          </Label>
          <textarea
            id="goal-description"
            name="description"
            rows={2}
            maxLength={500}
            placeholder="Why does this goal matter to you?"
            disabled={isPending}
            aria-invalid={Boolean(descriptionError)}
            aria-describedby={
              descriptionError ? "goal-description-error" : undefined
            }
            className="w-full rounded-lg border border-[#CFE0D5] bg-white px-2.5 py-2 text-sm text-[#12261D] placeholder:text-[#789284] transition-colors outline-none focus-visible:border-[#1B5E3E] focus-visible:ring-3 focus-visible:ring-[#1B5E3E]/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive"
          />
          {descriptionError ? (
            <p id="goal-description-error" className="text-xs text-[#A3362B]">
              {descriptionError}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={isPending}
            className="h-9 rounded-lg bg-[#14452F] px-4 text-sm font-medium text-[#FAF7F0] hover:bg-[#1B5E3E]"
          >
            {isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Creating goal...
              </>
            ) : (
              "Create Savings Goal"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
