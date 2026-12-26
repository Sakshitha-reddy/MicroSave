"use client";

import { useActionState, useId } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Loader2,
  Sparkles,
} from "lucide-react";
import {
  completeOnboarding,
  type CompleteOnboardingActionState,
} from "@/app/profile/actions";
import { Button } from "@/components/ui/button";

type OnboardingChecklistProps = {
  hasMonthlyTarget: boolean;
  hasSavingsGoal: boolean;
  hasDepositOrLiteracy: boolean;
};

const initialState: CompleteOnboardingActionState = {
  status: "idle",
  message: "",
};

export function OnboardingChecklist({
  hasMonthlyTarget,
  hasSavingsGoal,
  hasDepositOrLiteracy,
}: OnboardingChecklistProps) {
  const [state, formAction, isPending] = useActionState(
    completeOnboarding,
    initialState
  );
  const headingId = useId();

  const steps = [
    {
      id: "monthly-target",
      title: "Set a monthly savings target",
      description: "Choose a realistic ₹ goal for this month.",
      done: hasMonthlyTarget,
      href: "#monthly-savings-target",
      actionLabel: "Set target",
    },
    {
      id: "first-goal",
      title: "Create your first savings goal",
      description: "Give your savings a clear purpose, like emergencies or school fees.",
      done: hasSavingsGoal,
      href: "#savings-goals",
      actionLabel: "Create goal",
    },
    {
      id: "deposit-or-lesson",
      title: "Record a deposit or start a financial literacy lesson",
      description: "Log your first ₹ deposit or explore a bite-sized money guide.",
      done: hasDepositOrLiteracy,
      href: hasSavingsGoal ? "#savings-goals" : "#financial-literacy",
      actionLabel: hasSavingsGoal ? "Record deposit" : "Explore lessons",
      secondaryHref: hasSavingsGoal ? "#financial-literacy" : undefined,
      secondaryLabel: hasSavingsGoal ? "Or start a lesson" : undefined,
    },
  ];

  const completedCount = steps.filter((step) => step.done).length;
  const allCompleted = completedCount === steps.length;

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-[#C8E4D3] bg-[#FFFDF8] p-5 shadow-sm"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
            <Sparkles className="size-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id={headingId}
                className="text-base font-semibold text-[#14452F]"
              >
                Getting Started
              </h2>
              <span className="inline-flex items-center rounded-full border border-[#B4DFC7] bg-[#D9F2E4] px-2.5 py-0.5 text-[11px] font-medium text-[#14452F]">
                {completedCount} of {steps.length} completed
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#4D6B5C]">
              Complete these quick steps to set up your MicroSave dashboard.
            </p>
          </div>
        </div>

        <form action={formAction} className="shrink-0">
          <Button
            type="submit"
            variant={allCompleted ? "default" : "outline"}
            size="sm"
            disabled={isPending}
            className={
              allCompleted
                ? "h-8 rounded-lg bg-[#14452F] px-3 text-xs font-medium text-[#FAF7F0] hover:bg-[#1B5E3E]"
                : "h-8 rounded-lg border-[#CFE0D5] bg-[#FAF7F0] px-3 text-xs font-medium text-[#14452F] hover:bg-[#E8F7EE]"
            }
          >
            {isPending ? (
              <>
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                Saving...
              </>
            ) : allCompleted ? (
              "Finish & Hide"
            ) : (
              "Dismiss"
            )}
          </Button>
        </form>
      </div>

      {state.status === "error" && state.message ? (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg border border-[#E7C6C2] bg-[#FDF4F3] px-3 py-2 text-xs text-[#7A2E26]"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      ) : null}

      <ol className="mt-4 grid gap-2.5">
        {steps.map((step) => (
          <li
            key={step.id}
            className={`flex flex-col gap-2 rounded-xl border px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between ${
              step.done
                ? "border-[#D7E6DC] bg-[#F2F9F5]/70"
                : "border-[#DCE8DF] bg-[#FAF7F0]/60"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {step.done ? (
                <CheckCircle2
                  className="mt-0.5 size-4 shrink-0 text-[#1B5E3E]"
                  aria-hidden="true"
                />
              ) : (
                <Circle
                  className="mt-0.5 size-4 shrink-0 text-[#7A9888]"
                  aria-hidden="true"
                />
              )}
              <div>
                <p
                  className={`text-xs font-semibold ${
                    step.done
                      ? "text-[#2A5D43] line-through"
                      : "text-[#14452F]"
                  }`}
                >
                  {step.title}
                </p>
                <p className="text-[11px] text-[#4D6B5C]">{step.description}</p>
              </div>
            </div>

            {step.done ? (
              <span className="self-start text-[11px] font-medium text-[#1B5E3E] sm:self-center">
                Done
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                <a
                  href={step.href}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#CFE0D5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#14452F] transition-colors hover:bg-[#E8F7EE]"
                >
                  <span>{step.actionLabel}</span>
                  <ArrowRight className="size-3" aria-hidden="true" />
                </a>
                {step.secondaryHref && step.secondaryLabel ? (
                  <a
                    href={step.secondaryHref}
                    className="text-[11px] font-medium text-[#2A5D43] underline-offset-2 hover:underline"
                  >
                    {step.secondaryLabel}
                  </a>
                ) : null}
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
