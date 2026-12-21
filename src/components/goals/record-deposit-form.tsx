"use client";

import { useActionState, useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2, Loader2, Plus } from "lucide-react";
import {
  recordSavingsDeposit,
  type RecordDepositActionState,
} from "@/app/goals/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type RecordDepositFormProps = {
  goalId: string;
  goalName: string;
};

const initialState: RecordDepositActionState = {
  status: "idle",
  message: "",
};

export function RecordDepositForm({
  goalId,
  goalName,
}: RecordDepositFormProps) {
  const [state, formAction, isPending] = useActionState(
    recordSavingsDeposit,
    initialState
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
    }
  }, [state.status]);

  const amountId = `deposit-amount-${goalId}`;
  const dateId = `deposit-date-${goalId}`;
  const noteId = `deposit-note-${goalId}`;

  const amountError = state.fieldErrors?.amount?.[0];
  const dateError = state.fieldErrors?.contributionDate?.[0];
  const noteError = state.fieldErrors?.note?.[0];
  const goalError = state.fieldErrors?.goalId?.[0];

  return (
    <form
      ref={formRef}
      action={formAction}
      noValidate
      aria-label={`Record deposit for ${goalName}`}
      className="mt-4 grid gap-3 border-t border-[#E6EFE9] pt-4"
    >
      <input type="hidden" name="goalId" value={goalId} />

      <p className="text-xs font-semibold tracking-wide text-[#1B5E3E] uppercase">
        Record Deposit
      </p>

      {state.status === "error" && (goalError || state.message) ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#E7C6C2] bg-[#FDF4F3] px-2.5 py-2 text-xs text-[#7A2E26]"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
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

      <div className="grid grid-cols-2 gap-2.5">
        <div className="grid gap-1">
          <Label htmlFor={amountId} className="text-xs text-[#14452F]">
            Amount (₹)
          </Label>
          <Input
            id={amountId}
            name="amount"
            type="number"
            inputMode="decimal"
            placeholder="e.g., 100"
            required
            min="0.01"
            max="10000000"
            step="0.01"
            disabled={isPending}
            aria-invalid={Boolean(amountError)}
            aria-describedby={amountError ? `${amountId}-error` : undefined}
            className="h-8 border-[#CFE0D5] bg-white text-xs text-[#12261D] placeholder:text-[#789284] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
          />
          {amountError ? (
            <p id={`${amountId}-error`} className="text-[11px] text-[#A3362B]">
              {amountError}
            </p>
          ) : null}
        </div>

        <div className="grid gap-1">
          <Label htmlFor={dateId} className="text-xs text-[#14452F]">
            Date <span className="text-[#698576]">(optional)</span>
          </Label>
          <Input
            id={dateId}
            name="contributionDate"
            type="date"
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
      </div>

      <div className="grid gap-1">
        <Label htmlFor={noteId} className="text-xs text-[#14452F]">
          Note <span className="text-[#698576]">(optional)</span>
        </Label>
        <Input
          id={noteId}
          name="note"
          type="text"
          maxLength={300}
          placeholder="e.g., Weekly savings"
          disabled={isPending}
          aria-invalid={Boolean(noteError)}
          aria-describedby={noteError ? `${noteId}-error` : undefined}
          className="h-8 border-[#CFE0D5] bg-white text-xs text-[#12261D] placeholder:text-[#789284] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
        />
        {noteError ? (
          <p id={`${noteId}-error`} className="text-[11px] text-[#A3362B]">
            {noteError}
          </p>
        ) : null}
      </div>

      <Button
        type="submit"
        disabled={isPending}
        className="h-8 w-full rounded-lg bg-[#1B5E3E] px-3 text-xs font-medium text-[#FAF7F0] hover:bg-[#14452F]"
      >
        {isPending ? (
          <>
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            Recording...
          </>
        ) : (
          <>
            <Plus className="size-3.5" aria-hidden="true" />
            Add Deposit
          </>
        )}
      </Button>
    </form>
  );
}
