"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const utf8Encoder = new TextEncoder();

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required.")
    .max(254, "Email address must be 254 characters or fewer.")
    .pipe(z.email("Please enter a valid email address.")),
  password: z
    .string()
    .min(1, "Password is required.")
    .refine(
      (value) => utf8Encoder.encode(value).length <= 72,
      "Password is too long (maximum 72 bytes)."
    ),
});

export type LoginFieldErrors = {
  email?: string[];
  password?: string[];
};

export type LoginActionState = {
  status: "idle" | "error" | "success";
  message: string;
  email?: string;
  fieldErrors?: LoginFieldErrors;
};

export async function login(
  _prevState: LoginActionState,
  formData: FormData
): Promise<LoginActionState> {
  const rawEmail = formData.get("email");
  const rawPassword = formData.get("password");

  const email = typeof rawEmail === "string" ? rawEmail.trim() : "";
  const password = typeof rawPassword === "string" ? rawPassword : "";

  const parsed = loginSchema.safeParse({
    email,
    password,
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
      },
    };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error) {
      if (error.status === 429 || error.code === "over_request_rate_limit") {
        return {
          status: "error",
          message:
            "Too many login attempts. Please wait a moment and try again.",
          email: parsed.data.email,
        };
      }

      if (error.code === "email_not_confirmed") {
        return {
          status: "error",
          message:
            "Please confirm your email address using the link in your inbox before logging in.",
          email: parsed.data.email,
        };
      }

      if (error.code === "invalid_credentials") {
        return {
          status: "error",
          message: "Invalid email or password.",
          email: parsed.data.email,
        };
      }

      return {
        status: "error",
        message: "We could not log you in right now. Please try again.",
        email: parsed.data.email,
      };
    }

    if (!data.user || !data.session) {
      return {
        status: "error",
        message: "We could not log you in right now. Please try again.",
        email: parsed.data.email,
      };
    }
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the authentication service right now. Please try again later.",
      email: parsed.data.email,
    };
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function logout(): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Proceed to clear cached layout and redirect to login.
  }

  revalidatePath("/", "layout");
  redirect("/login");
}
