import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Lightbulb,
  Sprout,
} from "lucide-react";
import { LessonQuiz } from "@/components/literacy/lesson-quiz";
import { getSafeLiteracyModuleById } from "@/lib/literacy/modules";
import { createClient } from "@/lib/supabase/server";

type LiteracyProgressStatus = "not_started" | "in_progress" | "completed";

type LiteracyModuleDbRow = {
  id: string;
  estimated_minutes: number;
  passing_score: number;
  is_published: boolean;
};

type LiteracyProgressDbRow = {
  status: LiteracyProgressStatus;
  best_quiz_score: number | null;
  attempts_count: number;
};

function getStatusLabel(status: LiteracyProgressStatus): {
  label: string;
  badgeClassName: string;
} {
  switch (status) {
    case "completed":
      return {
        label: "Completed",
        badgeClassName: "border-[#B4DFC7] bg-[#D9F2E4] text-[#14452F]",
      };
    case "in_progress":
      return {
        label: "In progress",
        badgeClassName: "border-[#EAD39C] bg-[#FDF3D7] text-[#6B4E16]",
      };
    default:
      return {
        label: "Not started",
        badgeClassName: "border-[#D7E6DC] bg-[#F2F6F4] text-[#4D6B5C]",
      };
  }
}

function LessonFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Loading financial literacy lesson"
      className="grid gap-8"
    >
      <div className="h-48 animate-pulse rounded-2xl border border-[#CFE3D5] bg-[#1A563B]/20" />
      <div className="grid gap-4">
        <div className="h-36 animate-pulse rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8]" />
        <div className="h-36 animate-pulse rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8]" />
        <div className="h-36 animate-pulse rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8]" />
      </div>
    </div>
  );
}

async function LessonContent({
  params,
}: {
  params: Promise<{ moduleId: string }>;
}) {
  const { moduleId } = await params;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const safeLesson = getSafeLiteracyModuleById(moduleId);
  if (!safeLesson) {
    notFound();
  }

  const { data: moduleRow, error: moduleError } = await supabase
    .from("literacy_modules")
    .select("id, estimated_minutes, passing_score, is_published")
    .eq("id", moduleId)
    .eq("is_published", true)
    .maybeSingle<LiteracyModuleDbRow>();

  if (moduleError || !moduleRow) {
    notFound();
  }

  const { data: progressRow } = await supabase
    .from("financial_literacy_progress")
    .select("status, best_quiz_score, attempts_count")
    .eq("module_id", moduleId)
    .maybeSingle<LiteracyProgressDbRow>();

  const status: LiteracyProgressStatus = progressRow?.status ?? "not_started";
  const statusMeta = getStatusLabel(status);

  return (
    <>
      <section className="rounded-2xl border border-[#CFE3D5] bg-gradient-to-br from-[#14452F] via-[#1A563B] to-[#236B4A] p-6 text-[#FAF7F0] shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[#E3F3EA]">
            <BookOpen className="size-3.5" aria-hidden="true" />
            Financial Literacy
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[#E3F3EA]">
            <Clock className="size-3.5" aria-hidden="true" />
            {moduleRow.estimated_minutes} min read
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 ${statusMeta.badgeClassName}`}
          >
            {status === "completed" ? (
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
            ) : null}
            {statusMeta.label}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
          {safeLesson.title}
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#E3F3EA] sm:text-base">
          {safeLesson.introduction}
        </p>

        {progressRow && progressRow.attempts_count > 0 ? (
          <p className="mt-4 text-xs text-[#C7E9D5]">
            Best quiz score: {progressRow.best_quiz_score ?? 0}% ·{" "}
            {progressRow.attempts_count}{" "}
            {progressRow.attempts_count === 1 ? "attempt" : "attempts"}
          </p>
        ) : null}
      </section>

      <section aria-labelledby="lesson-sections-heading" className="grid gap-4">
        <h2 id="lesson-sections-heading" className="sr-only">
          Lesson Sections
        </h2>

        {safeLesson.sections.map((section) => (
          <article
            key={section.id}
            className="grid gap-3 rounded-2xl border border-[#DCE8DF] bg-[#FFFDF8] p-5 shadow-sm sm:p-6"
          >
            <h3 className="text-lg font-semibold text-[#14452F]">
              {section.heading}
            </h3>
            <p className="text-sm leading-relaxed text-[#2C4739] sm:text-base">
              {section.body}
            </p>
            <div className="flex items-start gap-2.5 rounded-xl border border-[#D4E6DA] bg-[#F2F9F5] p-3.5 text-sm text-[#1E4B35]">
              <Lightbulb
                className="mt-0.5 size-4 shrink-0 text-[#1B5E3E]"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                <span className="font-semibold">Example: </span>
                {section.example}
              </p>
            </div>
          </article>
        ))}
      </section>

      <LessonQuiz
        questions={safeLesson.questions}
        passingScore={moduleRow.passing_score}
      />
    </>
  );
}

export default function LiteracyLessonPage({
  params,
}: {
  params: Promise<{ moduleId: string }>;
}) {
  return (
    <div className="min-h-svh bg-[#FAF7F0] text-[#12261D]">
      <header className="sticky top-0 z-10 border-b border-[#DCE8DF] bg-[#FFFDF8]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#14452F] text-[#E6F5EC] shadow-sm">
              <Sprout className="size-4" aria-hidden="true" />
            </div>
            <span className="text-base font-bold tracking-tight text-[#14452F]">
              MicroSave
            </span>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D4E4D9] bg-[#FFFDF8] px-3.5 py-1.5 text-sm font-medium text-[#1B4D36] transition-colors hover:border-[#9ECBAE] hover:bg-[#E8F7EE]"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Back to Dashboard</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-4xl gap-8 px-4 py-8 sm:px-6 sm:py-10">
        <Suspense fallback={<LessonFallback />}>
          <LessonContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}
