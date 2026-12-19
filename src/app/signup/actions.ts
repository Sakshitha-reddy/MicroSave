"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const utf8Encoder = new TextEncoder();

const signupSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, "Email is required.")
      .max(254, "Email address must be 254 characters or fewer.")
      .pipe(z.email("Please enter a valid email address.")),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters long.")
      .refine(
        (value) => utf8Encoder.encode(value).length <= 72,
        "Password is too long (maximum 72 bytes)."
      ),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type SignupFieldErrors = {
  email?: string[];
  password?: string[];
  confirmPassword?: string[];
};

export type SignupActionState = {
  status: "idle" | "error" | "success";
  message: string;
  email?: string;
  fieldErrors?: SignupFieldErrors;
};

export async function signup(
  _prevState: SignupActionState,
  formData: FormData
): Promise<SignupActionState> {
  const rawEmail = formData.get("email");
  const rawPassword = formData.get("password");
  const rawConfirmPassword = formData.get("confirmPassword");

  const email = typeof rawEmail === "string" ? rawEmail.trim() : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";
  const confirmPassword =
    typeof rawConfirmPassword === "string" ? rawConfirmPassword : "";

  const parsed = signupSchema.safeParse({
    email,
    password,
    confirmPassword,
  });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    return {
      status: "error",
      message: "Please check the highlighted fields and try again.",
      email: email.length <= 254 ? email : "",
      fieldErrors: {
        email: flattened.fieldErrors.email,
        password: flattened.fieldErrors.password,
        confirmPassword: flattened.fieldErrors.confirmPassword,
      },
    };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error) {
      if (error.status === 429 || error.code === "over_email_send_rate_limit") {
        return {
          status: "error",
          message:
            "Too many signup attempts. Please wait a moment and try again.",
          email: parsed.data.email,
        };
      }

      if (error.code === "weak_password") {
        return {
          status: "error",
          message:
            "Please choose a stronger password using a mix of letters, numbers, or symbols.",
          email: parsed.data.email,
        };
      }

      return {
        status: "error",
        message:
          "We could not create your account right now. Please try again.",
        email: parsed.data.email,
      };
    }

    return {
      status: "success",
      message:
        "Please check your email inbox and click the confirmation link to verify your account before logging in.",
      email: parsed.data.email,
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the authentication service right now. Please try again later.",
      email: parsed.data.email,
    };
  }
}
