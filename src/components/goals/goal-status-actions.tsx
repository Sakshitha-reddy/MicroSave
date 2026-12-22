"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle,
  Archive,
  Loader2,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  setSavingsGoalStatus,
  type SetGoalStatusActionState,
} from "@/app/goals/actions";
import { Button } from "@/components/ui/button";

type GoalStatusActionsProps = {
  goalId: string;
  goalName: string;
  status: string;
};

const initialState: SetGoalStatusActionState = {
  status: "idle",
  message: "",
};

export function GoalStatusActions({
  goalId,
  goalName,
  status,
}: GoalStatusActionsProps) {
  const [isConfirmingArchive, setIsConfirmingArchive] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<
    "paused" | "active" | "archived" | null
  >(null);
  const [state, formAction, isPending] = useActionState(
    setSavingsGoalStatus,
    initialState
  );

  if (
    status !== "active" &&
    status !== "paused" &&
    status !== "completed" &&
    status !== "archived"
  ) {
    return null;
  }

  const errorMessage =
    state.fieldErrors?.goalId?.[0] ??
    state.fieldErrors?.status?.[0] ??
    state.message;

  return (
    <div className="mt-3 grid gap-2 border-t border-[#E6EFE9] pt-3">
      <div className="flex flex-wrap items-center gap-2">
        {status === "active" ? (
          <form
            action={formAction}
            onSubmit={() => setPendingTarget("paused")}
          >
            <input type="hidden" name="goalId" value={goalId} />
            <input type="hidden" name="status" value="paused" />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={isPending}
              aria-label={`Pause ${goalName}`}
              className="h-7 rounded-lg border-[#CFE0D5] bg-[#FAF7F0] px-2.5 text-xs font-medium text-[#14452F] hover:bg-[#E8F7EE]"
            >
              {isPending && pendingTarget === "paused" ? (
                <>
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  Pausing...
                </>
              ) : (
                <>
                  <Pause className="size-3.5" aria-hidden="true" />
                  Pause
                </>
              )}
            </Button>
          </form>
        ) : null}

        {status === "paused" ? (
          <form
            action={formAction}
            onSubmit={() => setPendingTarget("active")}
          >
            <input type="hidden" name="goalId" value={goalId} />
            <input type="hidden" name="status" value="active" />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={isPending}
              aria-label={`Resume ${goalName}`}
              className="h-7 rounded-lg border-[#9ECBAE] bg-[#E8F7EE] px-2.5 text-xs font-medium text-[#14452F] hover:bg-[#D7F0E1]"
            >
              {isPending && pendingTarget === "active" ? (
                <>
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  Resuming...
                </>
              ) : (
                <>
                  <Play className="size-3.5" aria-hidden="true" />
                  Resume
                </>
              )}
            </Button>
          </form>
        ) : null}

        {status === "archived" ? (
          <form
            action={formAction}
            onSubmit={() => setPendingTarget("active")}
          >
            <input type="hidden" name="goalId" value={goalId} />
            <input type="hidden" name="status" value="active" />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={isPending}
              aria-label={`Unarchive ${goalName}`}
              className="h-7 rounded-lg border-[#9ECBAE] bg-[#E8F7EE] px-2.5 text-xs font-medium text-[#14452F] hover:bg-[#D7F0E1]"
            >
              {isPending && pendingTarget === "active" ? (
                <>
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  Unarchiving...
                </>
              ) : (
                <>
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  Unarchive
                </>
              )}
            </Button>
          </form>
        ) : null}

        {status !== "archived" && !isConfirmingArchive ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            aria-expanded={isConfirmingArchive}
            aria-label={`Archive ${goalName}`}
            onClick={() => setIsConfirmingArchive(true)}
            className="h-7 rounded-lg border-[#E7C6C2] bg-[#FDF4F3] px-2.5 text-xs font-medium text-[#7A2E26] hover:bg-[#FAE6E3]"
          >
            <Archive className="size-3.5" aria-hidden="true" />
            Archive
          </Button>
        ) : null}
      </div>

      {isConfirmingArchive ? (
        <div
          role="region"
          aria-label={`Confirm archiving ${goalName}`}
          className="grid gap-2.5 rounded-xl border border-[#E7C6C2] bg-[#FDF4F3] p-3 text-xs text-[#7A2E26]"
        >
          <p className="leading-relaxed">
            Archive <span className="font-semibold">{goalName}</span>? It will
            be hidden from your active goals, while all contribution history is
            preserved.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <form
              action={formAction}
              onSubmit={() => setPendingTarget("archived")}
            >
              <input type="hidden" name="goalId" value={goalId} />
              <input type="hidden" name="status" value="archived" />
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="h-7 rounded-lg bg-[#8F3F36] px-2.5 text-xs font-medium text-white hover:bg-[#7A2E26]"
              >
                {isPending && pendingTarget === "archived" ? (
                  <>
                    <Loader2
                      className="size-3.5 animate-spin"
                      aria-hidden="true"
                    />
                    Archiving...
                  </>
                ) : (
                  "Confirm Archive"
                )}
              </Button>
            </form>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setIsConfirmingArchive(false)}
              className="h-7 rounded-lg border-[#E7C6C2] bg-white px-2.5 text-xs font-medium text-[#7A2E26] hover:bg-[#FAF7F0]"
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {state.status === "success" && state.message ? (
        <p
          role="status"
          aria-live="polite"
          className="text-xs font-medium text-[#1B5E3E]"
        >
          {state.message}
        </p>
      ) : null}

      {state.status === "error" && errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#E7C6C2] bg-[#FDF4F3] px-2.5 py-2 text-xs text-[#7A2E26]"
        >
          <AlertCircle
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{errorMessage}</span>
        </div>
      ) : null}
    </div>
  );
}
