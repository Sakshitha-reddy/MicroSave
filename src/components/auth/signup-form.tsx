"use client";

import { useActionState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import { signup, type SignupActionState } from "@/app/signup/actions";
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

const initialState: SignupActionState = {
  status: "idle",
  message: "",
};

export function SignupForm() {
  const [state, formAction, isPending] = useActionState(signup, initialState);

  const emailError = state.fieldErrors?.email?.[0];
  const passwordError = state.fieldErrors?.password?.[0];
  const confirmPasswordError = state.fieldErrors?.confirmPassword?.[0];

  if (state.status === "success") {
    return (
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="bg-muted text-foreground mx-auto mb-2 flex size-10 items-center justify-center rounded-full">
            <MailCheck className="size-5" aria-hidden="true" />
          </div>
          <CardTitle className="text-xl">Check your email</CardTitle>
          <CardDescription>
            We sent a confirmation step for your MicroSave account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            role="status"
            aria-live="polite"
            className="border-border bg-muted/60 text-foreground rounded-lg border px-3.5 py-3 text-sm leading-relaxed"
          >
            {state.message}
          </div>
          <p className="text-muted-foreground mt-3 text-center text-xs">
            Didn&apos;t see it? Check your spam or junk folder.
          </p>
        </CardContent>
        <CardFooter className="justify-center">
          <p className="text-muted-foreground text-sm">
            Already confirmed?{" "}
            <Link
              href="/login"
              className="text-foreground font-medium underline underline-offset-4 hover:opacity-80"
            >
              Log in
            </Link>
          </p>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <CardTitle className="text-xl">Create your account</CardTitle>
        <CardDescription>
          Enter your email and a password to get started with MicroSave.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form action={formAction} noValidate className="grid gap-4">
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
              autoComplete="new-password"
              placeholder="At least 8 characters"
              required
              minLength={8}
              maxLength={72}
              disabled={isPending}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={
                passwordError ? "password-error" : "password-hint"
              }
            />
            {passwordError ? (
              <p id="password-error" className="text-destructive text-xs">
                {passwordError}
              </p>
            ) : (
              <p id="password-hint" className="text-muted-foreground text-xs">
                Must be at least 8 characters long.
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your password"
              required
              minLength={8}
              maxLength={72}
              disabled={isPending}
              aria-invalid={Boolean(confirmPasswordError)}
              aria-describedby={
                confirmPasswordError ? "confirm-password-error" : undefined
              }
            />
            {confirmPasswordError ? (
              <p id="confirm-password-error" className="text-destructive text-xs">
                {confirmPasswordError}
              </p>
            ) : null}
          </div>

          <Button type="submit" disabled={isPending} className="mt-1 w-full">
            {isPending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden="true" />
                Creating account...
              </>
            ) : (
              "Sign up"
            )}
          </Button>
        </form>
      </CardContent>

      <CardFooter className="justify-center">
        <p className="text-muted-foreground text-sm">
          Already have an account?{" "}
          <Link
            href="/login"
            className="text-foreground font-medium underline underline-offset-4 hover:opacity-80"
          >
            Log in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
