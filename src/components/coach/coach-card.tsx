"use client";

import { useActionState, useId, useState } from "react";
import {
  AlertCircle,
  Loader2,
  MessageCircle,
  Send,
  Sparkles,
} from "lucide-react";
import {
  askMicroSaveCoach,
  type AskMicroSaveCoachActionState,
} from "@/app/coach/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const STARTER_QUESTIONS = [
  "How am I doing toward my monthly target?",
  "Which savings goal should I focus on next?",
  "Which financial literacy lesson should I take next?",
  "Give me a quick summary of my savings habits.",
] as const;

const MAX_QUESTION_LENGTH = 300;

const initialState: AskMicroSaveCoachActionState = {
  status: "idle",
  message: "",
  answer: null,
  question: "",
};

export function CoachCard() {
  const [question, setQuestion] = useState("");
  const [state, formAction, isPending] = useActionState(
    askMicroSaveCoach,
    initialState
  );

  const headingId = useId();
  const inputId = useId();
  const counterId = useId();
  const errorId = useId();

  const fieldError = state.fieldErrors?.question?.[0];
  const describedBy = fieldError ? `${errorId} ${counterId}` : counterId;

  return (
    <section
      id="microsave-coach"
      aria-labelledby={headingId}
      className="rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#14452F] text-[#E8F7EE]">
          <Sparkles className="size-4" aria-hidden="true" />
        </div>
        <div>
          <h2
            id={headingId}
            className="text-base font-semibold text-[#14452F]"
          >
            MicroSave Coach
          </h2>
          <p className="text-xs text-[#4D6B5C]">
            Ask a simple question about your ₹ savings, monthly target, goals,
            or literacy lessons.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-2">
        <p className="text-xs font-medium text-[#2A5D43]">
          Suggested questions
        </p>
        <div className="flex flex-wrap gap-2">
          {STARTER_QUESTIONS.map((starter) => (
            <Button
              key={starter}
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setQuestion(starter)}
              className="h-auto whitespace-normal rounded-full border-[#CFE0D5] bg-[#FAF7F0] px-3 py-1.5 text-left text-xs font-medium text-[#14452F] hover:border-[#9ECBAE] hover:bg-[#E8F7EE]"
            >
              {starter}
            </Button>
          ))}
        </div>
      </div>

      <form action={formAction} noValidate className="mt-4 grid gap-3">
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={inputId} className="text-xs text-[#14452F]">
              Your question
            </Label>
            <span
              id={counterId}
              className="text-[11px] text-[#597767] tabular-nums"
            >
              {question.length}/{MAX_QUESTION_LENGTH}
            </span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id={inputId}
              name="question"
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={MAX_QUESTION_LENGTH}
              placeholder="Ask about your monthly pace, goals, or next lesson..."
              disabled={isPending}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={describedBy}
              className="h-10 flex-1 border-[#CFE0D5] bg-white text-sm text-[#12261D] focus-visible:border-[#1B5E3E] focus-visible:ring-[#1B5E3E]/20"
            />
            <Button
              type="submit"
              disabled={isPending}
              className="h-10 shrink-0 rounded-lg bg-[#14452F] px-4 text-xs font-medium text-[#FAF7F0] hover:bg-[#1B5E3E]"
            >
              {isPending ? (
                <>
                  <Loader2
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  Thinking...
                </>
              ) : (
                <>
                  <Send className="size-3.5" aria-hidden="true" />
                  Ask Coach
                </>
              )}
            </Button>
          </div>

          {fieldError ? (
            <p id={errorId} role="alert" className="text-xs text-[#A3362B]">
              {fieldError}
            </p>
          ) : null}
        </div>
      </form>

      {state.status === "error" && !fieldError && state.message ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#E7C6C2] bg-[#FDF4F3] p-3.5 text-xs text-[#7A2E26]"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{state.message}</span>
        </div>
      ) : null}

      {state.status === "success" && state.answer ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 grid gap-2 rounded-xl border border-[#BFE3CD] bg-[#EBF7F0] p-4 text-sm text-[#14452F]"
        >
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1B5E3E]">
            <div className="flex items-center gap-2">
              <MessageCircle className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Coach Reply</span>
            </div>
            {state.source ? (
              <span className="rounded-full border border-[#BFE3CD] bg-[#FFFDF8] px-2.5 py-0.5 text-[11px] font-medium text-[#2A5D43]">
                {state.source === "gemini" ? "Gemini AI" : "Fallback guidance"}
              </span>
            ) : null}
          </div>
          {state.question ? (
            <p className="text-xs font-medium text-[#476657]">
              &ldquo;{state.question}&rdquo;
            </p>
          ) : null}
          <p className="leading-relaxed text-[#12261D]">{state.answer}</p>
        </div>
      ) : null}

      <p className="mt-3 text-[11px] text-[#597767]">
        Educational guidance based on your recorded MicroSave activity
        only—not professional financial, tax, or investment advice.
      </p>
    </section>
  );
}
