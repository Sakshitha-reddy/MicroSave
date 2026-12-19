import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Sign up | MicroSave",
  description: "Create your MicroSave account.",
};

export default function SignupPage() {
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
      <SignupForm />
    </main>
  );
}
