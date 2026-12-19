import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Log in | MicroSave",
  description: "Log in to your MicroSave account.",
};

export default function LoginPage() {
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
      <LoginForm />
    </main>
  );
}
