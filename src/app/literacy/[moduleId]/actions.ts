"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/dal";
import {
  getLiteracyModuleById,
  type QuizOptionIndex,
} from "@/lib/literacy/modules";
import { createAdminClient } from "@/lib/supabase/admin";

const MODULE_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const submitQuizSchema = z.object({
  moduleId: z
    .string()
    .trim()
    .min(1, "Module ID is required.")
    .max(64, "Invalid module ID.")
    .regex(MODULE_ID_PATTERN, "Invalid module ID."),
  attemptId: z.string().uuid("Invalid quiz attempt ID."),
  answers: z.record(
    z.string().min(1),
    z.number().int().min(0).max(3)
  ),
});

export type QuizQuestionFeedback = {
  questionId: string;
  selectedOptionIndex: QuizOptionIndex;
  correctOptionIndex: QuizOptionIndex;
  isCorrect: boolean;
  explanation: string;
};

export type SubmitQuizResult =
  | {
      ok: true;
      score: number;
      passed: boolean;
      passingScore: number;
      correctCount: number;
      totalQuestions: number;
      attemptsCount: number | null;
      bestScore: number | null;
      feedback: QuizQuestionFeedback[];
    }
  | {
      ok: false;
      error: string;
    };

type PublishedModuleRow = {
  id: string;
  passing_score: number;
  is_published: boolean;
};

type ProgressRpcRow = {
  attempts_count: number;
  best_quiz_score: number | null;
};

export async function submitQuizAttemptAction(input: {
  moduleId: string;
  attemptId: string;
  answers: Record<string, number>;
}): Promise<SubmitQuizResult> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      error: "Please sign in to submit your quiz.",
    };
  }

  const parsed = submitQuizSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Please select an answer for every question and try again.",
    };
  }

  const { moduleId, attemptId, answers } = parsed.data;
  const lesson = getLiteracyModuleById(moduleId);

  if (!lesson) {
    return {
      ok: false,
      error: "This financial literacy lesson could not be found.",
    };
  }

  const feedback: QuizQuestionFeedback[] = [];
  let correctCount = 0;

  for (const question of lesson.questions) {
    const selected = answers[question.id];
    if (
      selected === undefined ||
      !Number.isInteger(selected) ||
      selected < 0 ||
      selected > 3
    ) {
      return {
        ok: false,
        error: "Please answer all questions before submitting your quiz.",
      };
    }

    const selectedOptionIndex = selected as QuizOptionIndex;
    const isCorrect = selectedOptionIndex === question.correctOptionIndex;
    if (isCorrect) {
      correctCount += 1;
    }

    feedback.push({
      questionId: question.id,
      selectedOptionIndex,
      correctOptionIndex: question.correctOptionIndex,
      isCorrect,
      explanation: question.explanation,
    });
  }

  const score = Math.round((correctCount / lesson.questions.length) * 100);

  try {
    const admin = createAdminClient();

    const { data: moduleRow, error: moduleError } = await admin
      .from("literacy_modules")
      .select("id, passing_score, is_published")
      .eq("id", lesson.id)
      .eq("is_published", true)
      .maybeSingle<PublishedModuleRow>();

    if (moduleError || !moduleRow) {
      return {
        ok: false,
        error: "This lesson is not currently published.",
      };
    }

    const { data: progressData, error: rpcError } = await admin.rpc(
      "record_quiz_attempt",
      {
        p_user_id: user.id,
        p_module_id: lesson.id,
        p_score: score,
        p_attempt_id: attemptId,
      }
    );

    if (rpcError) {
      return {
        ok: false,
        error: "We could not save your quiz result right now. Please try again.",
      };
    }

    const progress = progressData as ProgressRpcRow | null;
    const passed = score >= moduleRow.passing_score;

    revalidatePath("/");
    revalidatePath(`/literacy/${lesson.id}`);

    return {
      ok: true,
      score,
      passed,
      passingScore: moduleRow.passing_score,
      correctCount,
      totalQuestions: lesson.questions.length,
      attemptsCount: progress?.attempts_count ?? null,
      bestScore: progress?.best_quiz_score ?? null,
      feedback,
    };
  } catch {
    return {
      ok: false,
      error: "We could not save your quiz result right now. Please try again.",
    };
  }
}
