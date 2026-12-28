import { Suspense } from "react";
import type { Metadata } from "next";
import {
  LoginForm,
  type LoginConfirmationStatus,
} from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Log in | MicroSave",
  description: "Log in to your MicroSave account.",
};

type LoginSearchParams = Promise<{
  confirmed?: string | string[];
  error?: string | string[];
}>;

function normalizeConfirmationStatus(params: {
  confirmed?: string | string[];
  error?: string | string[];
}): LoginConfirmationStatus {
  if (params.confirmed === "true") {
    return "confirmed";
  }
  if (params.error === "confirmation_failed") {
    return "confirmation_failed";
  }
  return null;
}

async function LoginFormWithStatus({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  const resolvedParams = await searchParams;
  const confirmationStatus = normalizeConfirmationStatus(resolvedParams);
  return <LoginForm confirmationStatus={confirmationStatus} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  return (
    <main className="bg-muted/30 flex min-h-svh flex-col items-center justify-center px-4 py-12">
      <div className="mb-6 text-center">
        <h1 className="text-foreground text-lg font-semibold tracking-tight">
          MicroSave
        </h1>
        <p className="text-muted-foreground text-sm">
          Simple savings tracking, one step at a time.
        </p>
      </div>
      <Suspense fallback={<LoginForm />}>
        <LoginFormWithStatus searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
