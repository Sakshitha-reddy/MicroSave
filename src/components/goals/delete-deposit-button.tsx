"use client";

import { useActionState, useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import {
  deleteSavingsDeposit,
  type DeleteDepositActionState,
} from "@/app/goals/actions";
import { Button } from "@/components/ui/button";

type DeleteDepositButtonProps = {
  contributionId: string;
  goalName: string;
  formattedAmount: string;
};

const initialState: DeleteDepositActionState = {
  status: "idle",
  message: "",
};

export function DeleteDepositButton({
  contributionId,
  goalName,
  formattedAmount,
}: DeleteDepositButtonProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [state, formAction, isPending] = useActionState(
    deleteSavingsDeposit,
    initialState
  );

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      {!isConfirming ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsConfirming(true)}
          aria-label={`Delete ${formattedAmount} deposit for ${goalName}`}
          className="h-7 rounded-full border-[#DCE8DF] bg-[#FAF7F0] px-2.5 text-xs font-medium text-[#597767] hover:border-[#E7C6C2] hover:bg-[#FDF4F3] hover:text-[#A3362B]"
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
          <span>Delete</span>
        </Button>
      ) : (
        <form
          action={formAction}
          className="flex flex-wrap items-center gap-1.5"
          aria-label={`Confirm deleting ${formattedAmount} deposit for ${goalName}`}
        >
          <input type="hidden" name="contributionId" value={contributionId} />
          <Button
            type="submit"
            variant="destructive"
            size="sm"
            disabled={isPending}
            className="h-7 rounded-full px-2.5 text-xs font-medium"
          >
            {isPending ? (
              <>
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                <span>Deleting...</span>
              </>
            ) : (
              <span>Confirm</span>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => setIsConfirming(false)}
            className="h-7 rounded-full border-[#CFE0D5] bg-[#FFFDF8] px-2.5 text-xs font-medium text-[#14452F] hover:bg-[#E8F7EE]"
          >
            Cancel
          </Button>
        </form>
      )}

      {state.status === "error" && state.message ? (
        <p role="alert" className="text-xs text-[#A3362B]">
          {state.message}
        </p>
      ) : null}
    </div>
  );
}
