"use server";

import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { calculateSavingsAnalytics } from "@/lib/analytics/savings";
import {
  buildCoachContext,
  type CoachGoalInput,
  type CoachLiteracyModuleInput,
  type CoachLiteracyProgressInput,
} from "@/lib/coach/context";
import { generateFallbackCoachReply } from "@/lib/coach/fallback";
import { createClient } from "@/lib/supabase/server";

const GEMINI_MODEL = "gemini-3.5-flash-lite";

const COACH_SYSTEM_INSTRUCTION = [
  "You are the MicroSave Coach, a supportive, beginner-friendly financial literacy and micro-savings guide for households saving in Indian Rupees (₹).",
  "Respond in 2 to 4 short, plain-language sentences.",
  "Ground your answer strictly in the provided JSON summary of the user's savings, goals, monthly target, and literacy lessons.",
  "Never invent numbers, dates, or goals that are not in the summary.",
  "Do not give professional financial, legal, tax, or investment advice; focus only on practical saving habits and MicroSave lessons.",
].join(" ");

const askCoachSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Please enter a question for your savings coach.")
    .max(300, "Please keep your question to 300 characters or fewer."),
});

export type AskMicroSaveCoachFieldErrors = {
  question?: string[];
};

export type AskMicroSaveCoachActionState = {
  status: "idle" | "error" | "success";
  message: string;
  answer: string | null;
  question: string;
  source?: "gemini" | "fallback";
  fieldErrors?: AskMicroSaveCoachFieldErrors;
};

type ContributionQueryRow = {
  goal_id: string;
  amount: number | string;
  contribution_date: string;
  savings_goals: { name: string } | { name: string }[] | null;
};

/**
 * Answers a user's savings or literacy question using server-fetched data,
 * Gemini when configured, and a deterministic rule-based fallback otherwise.
 */
export async function askMicroSaveCoach(
  _prevState: AskMicroSaveCoachActionState,
  formData: FormData
): Promise<AskMicroSaveCoachActionState> {
  const rawQuestion = formData.get("question");
  const parsed = askCoachSchema.safeParse({
    question: typeof rawQuestion === "string" ? rawQuestion : "",
  });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    return {
      status: "error",
      message: "Please check your question and try again.",
      answer: null,
      question: typeof rawQuestion === "string" ? rawQuestion.trim() : "",
      fieldErrors: {
        question: flattened.fieldErrors.question,
      },
    };
  }

  const { question } = parsed.data;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        status: "error",
        message: "Please log in to ask the MicroSave Coach.",
        answer: null,
        question,
      };
    }

    const [
      profileResult,
      goalsResult,
      contributionsResult,
      modulesResult,
      progressResult,
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("monthly_savings_target")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("savings_goals_with_progress")
        .select(
          "id, name, category, status, target_amount, saved_amount, remaining_amount, progress_percent, target_date"
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("savings_contributions")
        .select("goal_id, amount, contribution_date, savings_goals(name)")
        .eq("user_id", user.id)
        .order("contribution_date", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("literacy_modules")
        .select("id, title, sort_order")
        .order("sort_order", { ascending: true }),
      supabase
        .from("financial_literacy_progress")
        .select("module_id, status, best_quiz_score")
        .eq("user_id", user.id),
    ]);

    const goals = (goalsResult.data ?? []) as Array<
      CoachGoalInput & { id: string }
    >;
    const contributions = (contributionsResult.data ??
      []) as ContributionQueryRow[];
    const literacyModules = (modulesResult.data ??
      []) as CoachLiteracyModuleInput[];
    const literacyProgress = (progressResult.data ??
      []) as CoachLiteracyProgressInput[];

    const analytics = calculateSavingsAnalytics({
      goals,
      contributions,
    });

    const context = buildCoachContext({
      analytics,
      monthlySavingsTarget: profileResult.data?.monthly_savings_target ?? null,
      goals,
      literacyModules,
      literacyProgress,
    });

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      if (process.env.NODE_ENV === "development") {
        console.warn(
          "[MicroSave Coach] GEMINI_API_KEY is missing or blank; using fallback guidance."
        );
      }
      return {
        status: "success",
        message: "Coach reply ready.",
        answer: generateFallbackCoachReply(context, question),
        question,
        source: "fallback",
      };
    }

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `User question: ${question}\n\nMicroSave summary (JSON):\n${JSON.stringify(context)}`,
        config: {
          systemInstruction: COACH_SYSTEM_INSTRUCTION,
          maxOutputTokens: 300,
          temperature: 0.4,
        },
      });

      const replyText = response.text?.trim();
      if (replyText) {
        return {
          status: "success",
          message: "Coach reply ready.",
          answer: replyText,
          question,
          source: "gemini",
        };
      }

      if (process.env.NODE_ENV === "development") {
        console.warn(
          "[MicroSave Coach] Gemini returned an empty response; using fallback guidance.",
          {
            finishReason: response.candidates?.[0]?.finishReason ?? "unknown",
          }
        );
      }
    } catch (error) {
      // Fall back to deterministic rule-based guidance if Gemini is unavailable.
      if (process.env.NODE_ENV === "development") {
        console.error(
          "[MicroSave Coach] Gemini request failed; using fallback guidance:",
          error instanceof Error ? error.message : String(error)
        );
      }
    }

    return {
      status: "success",
      message: "Coach reply ready.",
      answer: generateFallbackCoachReply(context, question),
      question,
      source: "fallback",
    };
  } catch {
    return {
      status: "error",
      message:
        "We could not reach the MicroSave Coach right now. Please try again in a moment.",
      answer: null,
      question,
    };
  }
}
