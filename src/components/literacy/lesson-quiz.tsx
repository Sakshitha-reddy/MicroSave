"use client";

import { useState, useTransition } from "react";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  XCircle,
} from "lucide-react";
import {
  submitQuizAttemptAction,
  type QuizQuestionFeedback,
  type SubmitQuizResult,
} from "@/app/literacy/[moduleId]/actions";
import type { SafeQuizQuestion } from "@/lib/literacy/modules";

type LessonQuizProps = {
  questions: readonly SafeQuizQuestion[];
  passingScore: number;
};

type GradedResult = Extract<SubmitQuizResult, { ok: true }>;

export function LessonQuiz({ questions, passingScore }: LessonQuizProps) {
  const params = useParams<{ moduleId: string }>();
  const moduleId = Array.isArray(params.moduleId)
    ? (params.moduleId[0] ?? "")
    : (params.moduleId ?? "");

  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, number>
  >({});
  const [attemptId, setAttemptId] = useState<string>(() => crypto.randomUUID());
  const [result, setResult] = useState<GradedResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const answeredCount = questions.reduce(
    (count, question) =>
      selectedAnswers[question.id] !== undefined ? count + 1 : count,
    0
  );
  const allAnswered = answeredCount === questions.length;
  const isLocked = isPending || result !== null;

  const feedbackByQuestion = new Map<string, QuizQuestionFeedback>();
  if (result) {
    for (const item of result.feedback) {
      feedbackByQuestion.set(item.questionId, item);
    }
  }

  function handleSelectOption(questionId: string, optionIndex: number) {
    if (isLocked) {
      return;
    }
    setSubmitError(null);
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!allAnswered || isLocked || !moduleId) {
      return;
    }

    setSubmitError(null);

    startTransition(async () => {
      const response = await submitQuizAttemptAction({
        moduleId,
        attemptId,
        answers: selectedAnswers,
      });

      if (!response.ok) {
        setSubmitError(response.error);
        return;
      }

      setResult(response);
    });
  }

  function handleRetake() {
    if (isPending) {
      return;
    }
    setSelectedAnswers({});
    setResult(null);
    setSubmitError(null);
    setAttemptId(crypto.randomUUID());
  }

  return (
    <section
      aria-labelledby="lesson-quiz-heading"
      className="grid gap-5 rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-col gap-2 border-b border-[#E8F0EB] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#E8F7EE] text-[#14452F]">
            <HelpCircle className="size-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="lesson-quiz-heading"
              className="text-xl font-semibold tracking-tight text-[#14452F]"
            >
              Quick Knowledge Check
            </h2>
            <p className="mt-0.5 text-sm text-[#4D6B5C]">
              Select one answer for each of the {questions.length} questions.
              Passing score: {result?.passingScore ?? passingScore}%.
            </p>
          </div>
        </div>

        <span className="inline-flex w-fit items-center rounded-full border border-[#D7E6DC] bg-[#F2F9F5] px-3 py-1 text-xs font-medium text-[#2A5D43]">
          {answeredCount} of {questions.length} answered
        </span>
      </div>

      {result ? (
        <div
          role="status"
          aria-live="polite"
          className={`flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between ${
            result.passed
              ? "border-[#B4DFC7] bg-[#E8F7EE] text-[#14452F]"
              : "border-[#EAD39C] bg-[#FDF6E4] text-[#5C4312]"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                result.passed
                  ? "bg-[#14452F] text-[#E8F7EE]"
                  : "bg-[#8A631B] text-[#FFFDF8]"
              }`}
            >
              <Award className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-semibold">
                {result.passed
                  ? `Great job! You scored ${result.score}%`
                  : `You scored ${result.score}% — keep practicing`}
              </h3>
              <p className="mt-1 text-sm">
                You answered {result.correctCount} of {result.totalQuestions}{" "}
                questions correctly (passing score: {result.passingScore}%).
                {result.bestScore !== null
                  ? ` Best score: ${result.bestScore}%.`
                  : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRetake}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#C6DDD0] bg-[#FFFDF8] px-4 text-sm font-medium text-[#14452F] transition-colors hover:bg-[#F2F9F5]"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            <span>Retake Quiz</span>
          </button>
        </div>
      ) : null}

      {submitError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-[#E7C6C2] bg-[#FDF4F3] p-4 text-sm text-[#7A2E26]"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <p>{submitError}</p>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-6">
        {questions.map((question, questionIndex) => {
          const selectedIndex = selectedAnswers[question.id];
          const feedback = feedbackByQuestion.get(question.id);

          return (
            <fieldset
              key={question.id}
              disabled={isLocked}
              className="grid gap-3 rounded-xl border border-[#E3ECE6] bg-[#FCFBF7] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <legend className="px-1 text-sm font-semibold text-[#14452F] sm:text-base">
                  {questionIndex + 1}. {question.prompt}
                </legend>
                {feedback ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      feedback.isCorrect
                        ? "bg-[#D9F2E4] text-[#14452F]"
                        : "bg-[#FBE7E5] text-[#8F2D24]"
                    }`}
                  >
                    {feedback.isCorrect ? (
                      <>
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        Correct
                      </>
                    ) : (
                      <>
                        <XCircle className="size-3.5" aria-hidden="true" />
                        Incorrect
                      </>
                    )}
                  </span>
                ) : null}
              </div>

              <div className="grid gap-2.5">
                {question.options.map((option, optionIndex) => {
                  const isSelected = selectedIndex === optionIndex;
                  const isCorrectOption =
                    feedback?.correctOptionIndex === optionIndex;
                  const isWrongSelected =
                    feedback && isSelected && !feedback.isCorrect;
                  const inputId = `${question.id}-${option.id}`;

                  let optionStyle =
                    "border-[#DCE8DF] bg-[#FFFDF8] text-[#223B2E] hover:border-[#9ECBAE] hover:bg-[#F4FAF6]";
                  if (feedback) {
                    if (isCorrectOption) {
                      optionStyle =
                        "border-[#1B5E3E] bg-[#E8F7EE] text-[#14452F]";
                    } else if (isWrongSelected) {
                      optionStyle =
                        "border-[#D98278] bg-[#FDF4F3] text-[#7A2E26]";
                    } else {
                      optionStyle =
                        "border-[#E3ECE6] bg-[#FFFDF8]/70 text-[#597767]";
                    }
                  } else if (isSelected) {
                    optionStyle =
                      "border-[#1B5E3E] bg-[#E8F7EE] text-[#14452F]";
                  }

                  return (
                    <label
                      key={option.id}
                      htmlFor={inputId}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors ${
                        isLocked ? "cursor-default" : "cursor-pointer"
                      } ${optionStyle}`}
                    >
                      <input
                        id={inputId}
                        type="radio"
                        name={question.id}
                        value={optionIndex}
                        checked={isSelected}
                        disabled={isLocked}
                        onChange={() =>
                          handleSelectOption(question.id, optionIndex)
                        }
                        className="mt-0.5 size-4 shrink-0 accent-[#14452F]"
                      />
                      <span className="leading-relaxed">{option.text}</span>
                    </label>
                  );
                })}
              </div>

              {feedback ? (
                <div className="rounded-xl border border-[#D4E6DA] bg-[#F2F9F5] p-3.5 text-xs leading-relaxed text-[#1E4B35] sm:text-sm">
                  <span className="font-semibold">Explanation: </span>
                  {feedback.explanation}
                </div>
              ) : null}
            </fieldset>
          );
        })}

        <div className="flex flex-col gap-3 border-t border-[#E8F0EB] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-[#4D6B5C]">
            <CheckCircle2
              className={`size-4 shrink-0 ${
                allAnswered ? "text-[#1B5E3E]" : "text-[#8CA698]"
              }`}
              aria-hidden="true"
            />
            <span>
              {result
                ? "Quiz graded and saved to your progress."
                : allAnswered
                  ? "All questions answered. Ready to submit."
                  : `Please answer all ${questions.length} questions before submitting.`}
            </span>
          </div>

          <button
            type="submit"
            disabled={!allAnswered || isLocked}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-[#14452F] px-5 text-sm font-medium text-[#FAF7F0] shadow-sm transition-colors hover:bg-[#1B5E3E] disabled:cursor-not-allowed disabled:bg-[#9FB7AA]"
          >
            {isPending
              ? "Submitting..."
              : result
                ? "Submitted"
                : "Submit Quiz"}
          </button>
        </div>
      </form>
    </section>
  );
}
