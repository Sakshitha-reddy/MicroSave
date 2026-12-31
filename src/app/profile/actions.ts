"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const AMOUNT_PATTERN = /^\d+(?:\.\d{1,2})?$/;

const updateMonthlySavingsTargetSchema = z.object({
  monthlySavingsTarget: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || AMOUNT_PATTERN.test(value),
      "Enter a valid amount with up to 2 decimal places."
    )
    .transform((value) => (value === "" ? null : Number(value)))
    .refine(
      (value) =>
        value === null ||
        (Number.isFinite(value) && value >= 0 && value <= 10000000),
      "Monthly savings target must be between ₹0 and ₹1,00,00,000."
    ),
});

export type UpdateMonthlySavingsTargetFieldErrors = {
  monthlySavingsTarget?: string[];
};

export type UpdateMonthlySavingsTargetActionState = {
  status: "idle" | "error" | "success";
  message: string;
  fieldErrors?: UpdateMonthlySavingsTargetFieldErrors;
};

/**
 * Updates or clears the authenticated user's `profiles.monthly_savings_target`.
 */
export async function updateMonthlySavingsTarget(
  _prevState: UpdateMonthlySavingsTargetActionState,
  formData: FormData
): Promise<UpdateMonthlySavingsTargetActionState> {
  const rawMonthlySavingsTarget = formData.get("monthlySavingsTarget");

  const parsed = updateMonthlySavingsTargetSchema.safeParse({
    monthlySavingsTarget:
      typeof rawMonthlySavingsTarget === "string"
        ? rawMonthlySavingsTarget
        : "",
  });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    return {
      status: "error",
      message: "Please check your monthly savings target and try again.",
      fieldErrors: {
        monthlySavingsTarget: flattened.fieldErrors.monthlySavingsTarget,
      },
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        status: "error",
        message: "Please log in to update your monthly savings target.",
      };
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        monthly_savings_target: parsed.data.monthlySavingsTarget,
      })
      .eq("id", user.id);

    if (updateError) {
      if (updateError.code === "42501") {
        return {
          status: "error",
          message: "Please log in to update your monthly savings target.",
        };
      }

      if (updateError.code === "23514" || updateError.code === "22023") {
        return {
          status: "error",
          message:
            "Monthly savings target must be between ₹0 and ₹1,00,00,000.",
        };
      }

      return {
        status: "error",
        message:
          "We could not update your monthly savings target right now. Please try again.",
      };
    }

    revalidatePath("/");

    return {
      status: "success",
      message:
        parsed.data.monthlySavingsTarget === null
          ? "Monthly savings target cleared."
          : "Monthly savings target updated.",
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the savings service right now. Please try again later.",
    };
  }
}

const updateDisplayNameSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Please enter a display name.")
    .max(80, "Display name must be 80 characters or fewer.")
    .refine(
      (value) => !/[\u0000-\u001F\u007F]/.test(value),
      "Display name cannot contain control characters."
    ),
});

export type UpdateDisplayNameFieldErrors = {
  displayName?: string[];
};

export type UpdateDisplayNameActionState = {
  status: "idle" | "error" | "success";
  message: string;
  fieldErrors?: UpdateDisplayNameFieldErrors;
};

/**
 * Updates the authenticated user's `profiles.display_name`.
 */
export async function updateDisplayName(
  _prevState: UpdateDisplayNameActionState,
  formData: FormData
): Promise<UpdateDisplayNameActionState> {
  const rawDisplayName = formData.get("displayName");

  const parsed = updateDisplayNameSchema.safeParse({
    displayName: typeof rawDisplayName === "string" ? rawDisplayName : "",
  });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    return {
      status: "error",
      message: "Please check your display name and try again.",
      fieldErrors: {
        displayName: flattened.fieldErrors.displayName,
      },
    };
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        status: "error",
        message: "Please log in to update your profile.",
      };
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        display_name: parsed.data.displayName,
      })
      .eq("id", user.id);

    if (updateError) {
      if (updateError.code === "42501") {
        return {
          status: "error",
          message: "Please log in to update your profile.",
        };
      }

      if (updateError.code === "23514" || updateError.code === "22023") {
        return {
          status: "error",
          message: "Display name must be between 1 and 80 characters.",
        };
      }

      return {
        status: "error",
        message:
          "We could not update your display name right now. Please try again.",
      };
    }

    revalidatePath("/");

    return {
      status: "success",
      message: "Display name updated.",
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the profile service right now. Please try again later.",
    };
  }
}

export type CompleteOnboardingActionState = {
  status: "idle" | "error" | "success";
  message: string;
};

/**
 * Marks the authenticated user's onboarding checklist as completed/dismissed
 * by setting `profiles.onboarding_completed_at`.
 */
export async function completeOnboarding(
  _prevState: CompleteOnboardingActionState
): Promise<CompleteOnboardingActionState> {
  void _prevState;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        status: "error",
        message: "Please log in to update your onboarding status.",
      };
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        onboarding_completed_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      if (updateError.code === "42501") {
        return {
          status: "error",
          message: "Please log in to update your onboarding status.",
        };
      }

      return {
        status: "error",
        message:
          "We could not dismiss the checklist right now. Please try again.",
      };
    }

    revalidatePath("/");

    return {
      status: "success",
      message: "Getting started checklist dismissed.",
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the profile service right now. Please try again later.",
    };
  }
}

export type ReopenOnboardingActionState = {
  status: "idle" | "error" | "success";
  message: string;
};

/**
 * Reopens the authenticated user's onboarding checklist by clearing
 * `profiles.onboarding_completed_at`.
 */
export async function reopenOnboarding(
  _prevState: ReopenOnboardingActionState
): Promise<ReopenOnboardingActionState> {
  void _prevState;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return {
        status: "error",
        message: "Please log in to update your onboarding status.",
      };
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        onboarding_completed_at: null,
      })
      .eq("id", user.id);

    if (updateError) {
      if (updateError.code === "42501") {
        return {
          status: "error",
          message: "Please log in to update your onboarding status.",
        };
      }

      return {
        status: "error",
        message:
          "We could not restore the setup checklist right now. Please try again.",
      };
    }

    revalidatePath("/");

    return {
      status: "success",
      message: "Setup checklist restored on your dashboard.",
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the profile service right now. Please try again later.",
    };
  }
}
