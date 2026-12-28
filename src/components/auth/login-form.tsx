"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { login, type LoginActionState } from "@/app/login/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type LoginConfirmationStatus = "confirmed" | "confirmation_failed" | null;

type LoginFormProps = {
  confirmationStatus?: LoginConfirmationStatus;
};

const initialState: LoginActionState = {
  status: "idle",
  message: "",
};

export function LoginForm({ confirmationStatus = null }: LoginFormProps) {
  const [state, formAction, isPending] = useActionState(login, initialState);

  const emailError = state.fieldErrors?.email?.[0];
  const passwordError = state.fieldErrors?.password?.[0];

  if (state.status === "success") {
    return (
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="bg-muted text-foreground mx-auto mb-2 flex size-10 items-center justify-center rounded-full">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl">Welcome back</CardTitle>
          <CardDescription>Your session is now active.</CardDescription>
        </CardHeader>
        <CardContent>
          <div
            role="status"
            aria-live="polite"
            className="border-border bg-muted/60 text-foreground rounded-lg border px-3.5 py-3 text-sm leading-relaxed"
          >
            {state.message}
          </div>
        </CardContent>
        <CardFooter className="justify-center">
          <Link
            href="/"
            className="text-foreground text-sm font-medium underline underline-offset-4 hover:opacity-80"
          >
            Go to home
          </Link>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <CardTitle className="text-xl">Log in to your account</CardTitle>
        <CardDescription>
          Enter your email and password to access MicroSave.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form action={formAction} noValidate className="grid gap-4">
          {state.status === "idle" && confirmationStatus === "confirmed" ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2 rounded-lg border border-[#BFE3CD] bg-[#EBF7F0] px-3 py-2.5 text-sm text-[#14452F]"
            >
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>Email confirmed successfully. You can now log in.</span>
            </div>
          ) : null}

          {state.status === "idle" &&
          confirmationStatus === "confirmation_failed" ? (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                Email confirmation failed or the link expired. Please try again.
              </span>
            </div>
          ) : null}

          {state.status === "error" && state.message ? (
            <div
              role="alert"
              className="border-destructive/30 bg-destructive/10 text-destructive flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{state.message}</span>
            </div>
          ) : null}

          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              defaultValue={state.email ?? ""}
              required
              disabled={isPending}
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "email-error" : undefined}
            />
            {emailError ? (
              <p id="email-error" className="text-destructive text-xs">
                {emailError}
              </p>
            ) : null}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              maxLength={72}
              disabled={isPending}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={passwordError ? "password-error" : undefined}
            />
            {passwordError ? (
              <p id="password-error" className="text-destructive text-xs">
                {passwordError}
              </p>
            ) : null}
          </div>

          <Button type="submit" disabled={isPending} className="mt-1 w-full">
            {isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Logging in...
              </>
            ) : (
              "Log in"
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center">
        <p className="text-muted-foreground text-sm">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="text-foreground font-medium underline underline-offset-4 hover:opacity-80"
          >
            Sign up
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
