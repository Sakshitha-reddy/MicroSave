"use client";

import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Pencil, X } from "lucide-react";
import {
  updateSavingsGoal,
  type UpdateGoalActionState,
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

type EditGoalFormProps = {
  goal: {
    id: string;
    name: string;
    target_amount: number;
    category: string;
    target_date: string | null;
    description: string | null;
  };
};

const initialState: UpdateGoalActionState = {
  status: "idle",
  message: "",
};

export function EditGoalForm({ goal }: EditGoalFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    updateSavingsGoal,
    initialState
  );

  const panelId = `edit-goal-panel-${goal.id}`;
  const nameId = `edit-goal-name-${goal.id}`;
  const amountId = `edit-goal-amount-${goal.id}`;
  const categoryId = `edit-goal-category-${goal.id}`;
  const dateId = `edit-goal-date-${goal.id}`;
  const descriptionId = `edit-goal-description-${goal.id}`;

  const goalError = state.fieldErrors?.goalId?.[0];
  const nameError = state.fieldErrors?.name?.[0];
  const amountError = state.fieldErrors?.targetAmount?.[0];
  const categoryError = state.fieldErrors?.category?.[0];
  const dateError = state.fieldErrors?.targetDate?.[0];
  const descriptionError = state.fieldErrors?.description?.[0];

  return (
    <div className="mt-4 border-t border-[#E6EFE9] pt-3">
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => setIsOpen((prev) => !prev)}
          className="h-7 rounded-lg border-[#CFE0D5] bg-[#FAF7F0] px-2.5 text-xs font-medium text-[#14452F] hover:bg-[#E8F7EE]"
        >
          {isOpen ? (
            <>
              <X className="size-3.5" aria-hidden="true" />
              Close Edit
            </>
          ) : (
            <>
              <Pencil className="size-3.5" aria-hidden="true" />
              Edit Goal
            </>
          )}
        </Button>

        {!isOpen && state.status === "success" && state.message ? (
          <span
            role="status"
            aria-live="polite"
            className="text-xs font-medium text-[#1B5E3E]"
          >
            {state.message}
          </span>
        ) : null}
      </div>

      {isOpen ? (
        <form
          id={panelId}
          action={formAction}
          noValidate
          aria-label={`Edit ${goal.name}`}
          className="mt-3 grid gap-3 rounded-xl border border-[#DCE8DF] bg-[#FAF7F0]/70 p-3.5"
        >
          <input type="hidden" name="goalId" value={goal.id} />

          {state.status === "error" && (goalError || state.message) ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#E7C6C2] bg-[#FDF4F3] px-2.5 py-2 text-xs text-[#7A2E26]"
            >
              <AlertCircle
                className="mt-0.5 size-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{goalError ?? state.message}</span>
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

          <div className="grid gap-1">
            <Label htmlFor={nameId} className="text-xs text-[#14452F]">
              Goal name
            </Label>
            <Input
              id={nameId}
              name="name"
              type="text"
              defaultValue={goal.name}
              required
              maxLength={100}
              disabled={isPending}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? `${nameId}-error` : undefined}
              className="h-8 border-[#CFE0D5] bg-white text-xs text-[#12261D] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
            />
            {nameError ? (
              <p id={`${nameId}-error`} className="text-[11px] text-[#A3362B]">
                {nameError}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="grid gap-1">
              <Label htmlFor={amountId} className="text-xs text-[#14452F]">
                Target (₹)
              </Label>
              <Input
                id={amountId}
                name="targetAmount"
                type="number"
                inputMode="decimal"
                defaultValue={String(goal.target_amount)}
                required
                min="0.01"
                max="10000000"
                step="0.01"
                disabled={isPending}
                aria-invalid={Boolean(amountError)}
                aria-describedby={amountError ? `${amountId}-error` : undefined}
                className="h-8 border-[#CFE0D5] bg-white text-xs text-[#12261D] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
              />
              {amountError ? (
                <p
                  id={`${amountId}-error`}
                  className="text-[11px] text-[#A3362B]"
                >
                  {amountError}
                </p>
              ) : null}
            </div>

            <div className="grid gap-1">
              <Label htmlFor={categoryId} className="text-xs text-[#14452F]">
                Category
              </Label>
              <select
                id={categoryId}
                name="category"
                defaultValue={goal.category}
                disabled={isPending}
                aria-invalid={Boolean(categoryError)}
                aria-describedby={
                  categoryError ? `${categoryId}-error` : undefined
                }
                className="h-8 w-full rounded-lg border border-[#CFE0D5] bg-white px-2 text-xs text-[#12261D] outline-none focus-visible:border-[#1B5E3E] focus-visible:ring-3 focus-visible:ring-[#1B5E3E]/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive"
              >
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {categoryError ? (
                <p
                  id={`${categoryId}-error`}
                  className="text-[11px] text-[#A3362B]"
                >
                  {categoryError}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-1">
            <Label htmlFor={dateId} className="text-xs text-[#14452F]">
              Target date <span className="text-[#698576]">(optional)</span>
            </Label>
            <Input
              id={dateId}
              name="targetDate"
              type="date"
              defaultValue={goal.target_date ?? ""}
              disabled={isPending}
              aria-invalid={Boolean(dateError)}
              aria-describedby={dateError ? `${dateId}-error` : undefined}
              className="h-8 border-[#CFE0D5] bg-white text-xs text-[#12261D] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
            />
            {dateError ? (
              <p id={`${dateId}-error`} className="text-[11px] text-[#A3362B]">
                {dateError}
              </p>
            ) : null}
          </div>

          <div className="grid gap-1">
            <Label htmlFor={descriptionId} className="text-xs text-[#14452F]">
              Description <span className="text-[#698576]">(optional)</span>
            </Label>
            <textarea
              id={descriptionId}
              name="description"
              rows={2}
              maxLength={500}
              defaultValue={goal.description ?? ""}
              disabled={isPending}
              aria-invalid={Boolean(descriptionError)}
              aria-describedby={
                descriptionError ? `${descriptionId}-error` : undefined
              }
              className="w-full rounded-lg border border-[#CFE0D5] bg-white px-2.5 py-1.5 text-xs text-[#12261D] outline-none focus-visible:border-[#1B5E3E] focus-visible:ring-3 focus-visible:ring-[#1B5E3E]/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive"
            />
            {descriptionError ? (
              <p
                id={`${descriptionId}-error`}
                className="text-[11px] text-[#A3362B]"
              >
                {descriptionError}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setIsOpen(false)}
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
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
