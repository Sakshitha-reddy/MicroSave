"use client";

import { useActionState, useId, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, User } from "lucide-react";
import {
  reopenOnboarding,
  updateDisplayName,
  type ReopenOnboardingActionState,
  type UpdateDisplayNameActionState,
} from "@/app/profile/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ProfileDialogProps = {
  email: string | null;
  displayName: string | null;
  isOnboardingDismissed: boolean;
};

const initialState: UpdateDisplayNameActionState = {
  status: "idle",
  message: "",
};

const initialReopenState: ReopenOnboardingActionState = {
  status: "idle",
  message: "",
};

export function ProfileDialog({
  email,
  displayName,
  isOnboardingDismissed,
}: ProfileDialogProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, isPending] = useActionState(
    updateDisplayName,
    initialState
  );
  const [reopenState, reopenFormAction, isReopening] = useActionState(
    reopenOnboarding,
    initialReopenState
  );

  const emailId = useId();
  const displayNameId = useId();
  const errorId = useId();
  const hintId = useId();

  const fieldError = state.fieldErrors?.displayName?.[0];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D4E4D9] bg-[#FFFDF8] px-3.5 py-1.5 font-medium text-[#1B4D36] transition-colors hover:border-[#9ECBAE] hover:bg-[#E8F7EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14452F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FFFDF8]">
        <User className="size-3.5" aria-hidden="true" />
        <span>Profile</span>
      </DialogTrigger>

      <DialogContent className="border border-[#DCE8DF] bg-[#FFFDF8] p-5 text-[#12261D] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-[#14452F]">
            Your Profile
          </DialogTitle>
          <DialogDescription className="text-xs text-[#4D6B5C]">
            Personalize how MicroSave greets you on your dashboard.
          </DialogDescription>
        </DialogHeader>

        {state.status === "error" && (fieldError || state.message) ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-[#E7C6C2] bg-[#FDF4F3] px-3 py-2 text-xs text-[#7A2E26]"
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
            className="flex items-start gap-2 rounded-lg border border-[#BFE3CD] bg-[#EBF7F0] px-3 py-2 text-xs text-[#14452F]"
          >
            <CheckCircle2
              className="mt-0.5 size-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>{state.message}</span>
          </div>
        ) : null}

        <form action={formAction} noValidate className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor={emailId} className="text-xs text-[#14452F]">
              Email address
            </Label>
            <Input
              id={emailId}
              type="email"
              value={email ?? "Not available"}
              readOnly
              aria-readonly="true"
              className="h-9 cursor-default border-[#DCE8DF] bg-[#F2F6F4] text-sm text-[#4D6B5C] focus-visible:border-[#DCE8DF] focus-visible:ring-0"
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor={displayNameId} className="text-xs text-[#14452F]">
              Display name
            </Label>
            <Input
              key={displayName ?? "empty"}
              id={displayNameId}
              name="displayName"
              type="text"
              placeholder="e.g. Asha"
              defaultValue={displayName ?? ""}
              required
              maxLength={80}
              disabled={isPending}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? `${errorId} ${hintId}` : hintId}
              className="h-9 border-[#CFE0D5] bg-white text-sm text-[#12261D] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
            />
            <p id={hintId} className="text-[11px] text-[#597767]">
              Enter 1 to 80 characters.
            </p>
            {fieldError ? (
              <p id={errorId} className="text-[11px] text-[#A3362B]">
                {fieldError}
              </p>
            ) : null}
          </div>

          <DialogFooter className="-mx-5 -mb-5 border-[#DCE8DF] bg-[#FAF7F0]/80 px-5 py-3.5">
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  className="h-8 rounded-lg border-[#CFE0D5] bg-white px-3 text-xs text-[#14452F] hover:bg-[#E8F7EE]"
                />
              }
            >
              Close
            </DialogClose>
            <Button
              type="submit"
              size="sm"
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
                "Save Profile"
              )}
            </Button>
          </DialogFooter>
        </form>

        {isOnboardingDismissed || reopenState.status !== "idle" ? (
          <div className="mt-2 grid gap-2.5 border-t border-[#DCE8DF] pt-4">
            {reopenState.status === "error" && reopenState.message ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#E7C6C2] bg-[#FDF4F3] px-3 py-2 text-xs text-[#7A2E26]"
              >
                <AlertCircle
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{reopenState.message}</span>
              </div>
            ) : null}

            {reopenState.status === "success" && reopenState.message ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-2 rounded-lg border border-[#BFE3CD] bg-[#EBF7F0] px-3 py-2 text-xs text-[#14452F]"
              >
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{reopenState.message}</span>
              </div>
            ) : null}

            {isOnboardingDismissed ? (
              <form
                action={reopenFormAction}
                className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-xs font-semibold text-[#14452F]">
                    Getting Started checklist
                  </p>
                  <p className="text-[11px] text-[#4D6B5C]">
                    Show the setup checklist again on your dashboard.
                  </p>
                </div>
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  disabled={isReopening}
                  className="h-8 w-fit shrink-0 rounded-lg border-[#CFE0D5] bg-[#FAF7F0] px-3 text-xs font-medium text-[#14452F] hover:bg-[#E8F7EE]"
                >
                  {isReopening ? (
                    <>
                      <Loader2
                        className="size-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      Restoring...
                    </>
                  ) : (
                    <>
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      Show Setup Checklist
                    </>
                  )}
                </Button>
              </form>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
