"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const GOAL_CATEGORIES = [
  "emergency",
  "education",
  "healthcare",
  "housing",
  "livelihood",
  "household",
  "other",
] as const;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const AMOUNT_PATTERN = /^\d+(?:\.\d{1,2})?$/;

function getLocalTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isValidCalendarDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }

  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

const createGoalSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Goal name is required.")
    .max(100, "Goal name must be 100 characters or fewer."),
  targetAmount: z
    .string()
    .trim()
    .min(1, "Target amount is required.")
    .refine(
      (value) => AMOUNT_PATTERN.test(value),
      "Enter a valid amount with up to 2 decimal places."
    )
    .transform((value) => Number(value))
    .refine(
      (value) => Number.isFinite(value) && value > 0 && value <= 10000000,
      "Target amount must be greater than ₹0 and at most ₹1,00,00,000."
    ),
  category: z.enum(GOAL_CATEGORIES, {
    message: "Please select a valid category.",
  }),
  targetDate: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isValidCalendarDate(value),
      "Please enter a valid target date."
    )
    .refine(
      (value) => value === "" || value >= getLocalTodayIsoDate(),
      "Target date cannot be in the past."
    )
    .transform((value) => (value === "" ? null : value)),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer.")
    .transform((value) => (value === "" ? null : value)),
});

export type CreateGoalFieldErrors = {
  name?: string[];
  targetAmount?: string[];
  category?: string[];
  targetDate?: string[];
  description?: string[];
};

export type CreateGoalActionState = {
  status: "idle" | "error" | "success";
  message: string;
  fieldErrors?: CreateGoalFieldErrors;
};

export async function createSavingsGoal(
  _prevState: CreateGoalActionState,
  formData: FormData
): Promise<CreateGoalActionState> {
  const rawName = formData.get("name");
  const rawTargetAmount = formData.get("targetAmount");
  const rawCategory = formData.get("category");
  const rawTargetDate = formData.get("targetDate");
  const rawDescription = formData.get("description");

  const parsed = createGoalSchema.safeParse({
    name: typeof rawName === "string" ? rawName : "",
    targetAmount: typeof rawTargetAmount === "string" ? rawTargetAmount : "",
    category: typeof rawCategory === "string" ? rawCategory : "",
    targetDate: typeof rawTargetDate === "string" ? rawTargetDate : "",
    description: typeof rawDescription === "string" ? rawDescription : "",
  });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    return {
      status: "error",
      message: "Please check the highlighted fields and try again.",
      fieldErrors: {
        name: flattened.fieldErrors.name,
        targetAmount: flattened.fieldErrors.targetAmount,
        category: flattened.fieldErrors.category,
        targetDate: flattened.fieldErrors.targetDate,
        description: flattened.fieldErrors.description,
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
        message: "Please log in to create a savings goal.",
      };
    }

    const { error: rpcError } = await supabase.rpc("create_savings_goal", {
      p_name: parsed.data.name,
      p_target_amount: parsed.data.targetAmount,
      p_currency_code: "INR",
      p_target_date: parsed.data.targetDate,
      p_category: parsed.data.category,
      p_description: parsed.data.description,
    });

    if (rpcError) {
      if (rpcError.code === "42501") {
        return {
          status: "error",
          message: "Please log in to create a savings goal.",
        };
      }

      if (rpcError.code === "22023") {
        return {
          status: "error",
          message: "Please check your goal details and try again.",
        };
      }

      return {
        status: "error",
        message:
          "We could not create your savings goal right now. Please try again.",
      };
    }

    revalidatePath("/");

    return {
      status: "success",
      message: "Your savings goal has been created.",
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the savings service right now. Please try again later.",
    };
  }
}

const recordDepositSchema = z.object({
  goalId: z.string().trim().uuid("Invalid savings goal."),
  amount: z
    .string()
    .trim()
    .min(1, "Deposit amount is required.")
    .refine(
      (value) => AMOUNT_PATTERN.test(value),
      "Enter a valid amount with up to 2 decimal places."
    )
    .transform((value) => Number(value))
    .refine(
      (value) => Number.isFinite(value) && value > 0 && value <= 10000000,
      "Deposit amount must be greater than ₹0 and at most ₹1,00,00,000."
    ),
  contributionDate: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isValidCalendarDate(value),
      "Please enter a valid deposit date."
    )
    .transform((value) => (value === "" ? getLocalTodayIsoDate() : value)),
  note: z
    .string()
    .trim()
    .max(300, "Note must be 300 characters or fewer.")
    .transform((value) => (value === "" ? null : value)),
});

export type RecordDepositFieldErrors = {
  goalId?: string[];
  amount?: string[];
  contributionDate?: string[];
  note?: string[];
};

export type RecordDepositActionState = {
  status: "idle" | "error" | "success";
  message: string;
  fieldErrors?: RecordDepositFieldErrors;
};

export async function recordSavingsDeposit(
  _prevState: RecordDepositActionState,
  formData: FormData
): Promise<RecordDepositActionState> {
  const rawGoalId = formData.get("goalId");
  const rawAmount = formData.get("amount");
  const rawContributionDate = formData.get("contributionDate");
  const rawNote = formData.get("note");

  const parsed = recordDepositSchema.safeParse({
    goalId: typeof rawGoalId === "string" ? rawGoalId : "",
    amount: typeof rawAmount === "string" ? rawAmount : "",
    contributionDate:
      typeof rawContributionDate === "string" ? rawContributionDate : "",
    note: typeof rawNote === "string" ? rawNote : "",
  });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    return {
      status: "error",
      message: "Please check the highlighted deposit fields and try again.",
      fieldErrors: {
        goalId: flattened.fieldErrors.goalId,
        amount: flattened.fieldErrors.amount,
        contributionDate: flattened.fieldErrors.contributionDate,
        note: flattened.fieldErrors.note,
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
        message: "Please log in to record a savings deposit.",
      };
    }

    const { error: rpcError } = await supabase.rpc(
      "record_savings_contribution",
      {
        p_goal_id: parsed.data.goalId,
        p_amount: parsed.data.amount,
        p_contribution_date: parsed.data.contributionDate,
        p_note: parsed.data.note,
      }
    );

    if (rpcError) {
      if (rpcError.code === "42501") {
        return {
          status: "error",
          message: "Please log in to record a savings deposit.",
        };
      }

      if (rpcError.code === "P0002") {
        return {
          status: "error",
          message: "We could not find that savings goal.",
        };
      }

      if (rpcError.code === "22023") {
        return {
          status: "error",
          message:
            "Please check your deposit details, or make sure the goal is active.",
        };
      }

      return {
        status: "error",
        message:
          "We could not record your deposit right now. Please try again.",
      };
    }

    revalidatePath("/");

    return {
      status: "success",
      message: "Deposit recorded.",
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the savings service right now. Please try again later.",
    };
  }
}

const updateGoalSchema = z.object({
  goalId: z.string().trim().uuid("Invalid savings goal."),
  name: z
    .string()
    .trim()
    .min(1, "Goal name is required.")
    .max(100, "Goal name must be 100 characters or fewer."),
  targetAmount: z
    .string()
    .trim()
    .min(1, "Target amount is required.")
    .refine(
      (value) => AMOUNT_PATTERN.test(value),
      "Enter a valid amount with up to 2 decimal places."
    )
    .transform((value) => Number(value))
    .refine(
      (value) => Number.isFinite(value) && value > 0 && value <= 10000000,
      "Target amount must be greater than ₹0 and at most ₹1,00,00,000."
    ),
  category: z.enum(GOAL_CATEGORIES, {
    message: "Please select a valid category.",
  }),
  targetDate: z
    .string()
    .trim()
    .refine(
      (value) => value === "" || isValidCalendarDate(value),
      "Please enter a valid target date."
    )
    .transform((value) => (value === "" ? null : value)),
  description: z
    .string()
    .trim()
    .max(500, "Description must be 500 characters or fewer.")
    .transform((value) => (value === "" ? null : value)),
});

export type UpdateGoalFieldErrors = {
  goalId?: string[];
  name?: string[];
  targetAmount?: string[];
  category?: string[];
  targetDate?: string[];
  description?: string[];
};

export type UpdateGoalActionState = {
  status: "idle" | "error" | "success";
  message: string;
  fieldErrors?: UpdateGoalFieldErrors;
};

export async function updateSavingsGoal(
  _prevState: UpdateGoalActionState,
  formData: FormData
): Promise<UpdateGoalActionState> {
  const rawGoalId = formData.get("goalId");
  const rawName = formData.get("name");
  const rawTargetAmount = formData.get("targetAmount");
  const rawCategory = formData.get("category");
  const rawTargetDate = formData.get("targetDate");
  const rawDescription = formData.get("description");

  const parsed = updateGoalSchema.safeParse({
    goalId: typeof rawGoalId === "string" ? rawGoalId : "",
    name: typeof rawName === "string" ? rawName : "",
    targetAmount: typeof rawTargetAmount === "string" ? rawTargetAmount : "",
    category: typeof rawCategory === "string" ? rawCategory : "",
    targetDate: typeof rawTargetDate === "string" ? rawTargetDate : "",
    description: typeof rawDescription === "string" ? rawDescription : "",
  });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    return {
      status: "error",
      message: "Please check the highlighted fields and try again.",
      fieldErrors: {
        goalId: flattened.fieldErrors.goalId,
        name: flattened.fieldErrors.name,
        targetAmount: flattened.fieldErrors.targetAmount,
        category: flattened.fieldErrors.category,
        targetDate: flattened.fieldErrors.targetDate,
        description: flattened.fieldErrors.description,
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
        message: "Please log in to update a savings goal.",
      };
    }

    const { error: rpcError } = await supabase.rpc("update_savings_goal", {
      p_goal_id: parsed.data.goalId,
      p_name: parsed.data.name,
      p_target_amount: parsed.data.targetAmount,
      p_currency_code: "INR",
      p_target_date: parsed.data.targetDate,
      p_category: parsed.data.category,
      p_description: parsed.data.description,
    });

    if (rpcError) {
      if (rpcError.code === "42501") {
        return {
          status: "error",
          message: "Please log in to update a savings goal.",
        };
      }

      if (rpcError.code === "P0002") {
        return {
          status: "error",
          message: "We could not find that savings goal.",
        };
      }

      if (rpcError.code === "22023") {
        return {
          status: "error",
          message: "Please check your goal details and try again.",
        };
      }

      return {
        status: "error",
        message:
          "We could not update your savings goal right now. Please try again.",
      };
    }

    revalidatePath("/");

    return {
      status: "success",
      message: "Goal updated.",
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the savings service right now. Please try again later.",
    };
  }
}

const GOAL_STATUS_VALUES = ["active", "paused", "archived"] as const;

const setGoalStatusSchema = z.object({
  goalId: z.string().trim().uuid("Invalid savings goal."),
  status: z.enum(GOAL_STATUS_VALUES, {
    message: "Please select a valid goal status.",
  }),
});

export type SetGoalStatusFieldErrors = {
  goalId?: string[];
  status?: string[];
};

export type SetGoalStatusActionState = {
  status: "idle" | "error" | "success";
  message: string;
  fieldErrors?: SetGoalStatusFieldErrors;
};

export async function setSavingsGoalStatus(
  _prevState: SetGoalStatusActionState,
  formData: FormData
): Promise<SetGoalStatusActionState> {
  const rawGoalId = formData.get("goalId");
  const rawStatus = formData.get("status");

  const parsed = setGoalStatusSchema.safeParse({
    goalId: typeof rawGoalId === "string" ? rawGoalId : "",
    status: typeof rawStatus === "string" ? rawStatus : "",
  });

  if (!parsed.success) {
    const flattened = z.flattenError(parsed.error);
    return {
      status: "error",
      message: "Invalid goal status request.",
      fieldErrors: {
        goalId: flattened.fieldErrors.goalId,
        status: flattened.fieldErrors.status,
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
        message: "Please log in to update a savings goal.",
      };
    }

    const { error: rpcError } = await supabase.rpc(
      "set_savings_goal_status",
      {
        p_goal_id: parsed.data.goalId,
        p_status: parsed.data.status,
      }
    );

    if (rpcError) {
      if (rpcError.code === "42501") {
        return {
          status: "error",
          message: "Please log in to update a savings goal.",
        };
      }

      if (rpcError.code === "P0002") {
        return {
          status: "error",
          message: "We could not find that savings goal.",
        };
      }

      if (rpcError.code === "22023") {
        return {
          status: "error",
          message:
            parsed.data.status === "paused"
              ? "Completed or archived goals cannot be paused."
              : "This goal status change is not allowed right now.",
        };
      }

      return {
        status: "error",
        message:
          "We could not update your savings goal status right now. Please try again.",
      };
    }

    revalidatePath("/");

    const successMessages: Record<
      (typeof GOAL_STATUS_VALUES)[number],
      string
    > = {
      paused: "Goal paused.",
      active: "Goal resumed.",
      archived: "Goal archived.",
    };

    return {
      status: "success",
      message: successMessages[parsed.data.status],
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the savings service right now. Please try again later.",
    };
  }
}

const deleteDepositSchema = z.object({
  contributionId: z.string().trim().uuid("Invalid savings deposit."),
});

export type DeleteDepositActionState = {
  status: "idle" | "error" | "success";
  message: string;
};

export async function deleteSavingsDeposit(
  _prevState: DeleteDepositActionState,
  formData: FormData
): Promise<DeleteDepositActionState> {
  const rawContributionId = formData.get("contributionId");
  const parsed = deleteDepositSchema.safeParse({
    contributionId:
      typeof rawContributionId === "string" ? rawContributionId : "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Invalid savings deposit.",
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
        message: "Please log in to delete a savings deposit.",
      };
    }

    const { error: rpcError } = await supabase.rpc(
      "delete_savings_contribution",
      {
        p_contribution_id: parsed.data.contributionId,
      }
    );

    if (rpcError) {
      if (rpcError.code === "42501") {
        return {
          status: "error",
          message: "Please log in to delete a savings deposit.",
        };
      }

      if (rpcError.code === "P0002") {
        return {
          status: "error",
          message: "We could not find that savings deposit.",
        };
      }

      if (rpcError.code === "22023") {
        return {
          status: "error",
          message: "Unarchive this goal before deleting its deposits.",
        };
      }

      return {
        status: "error",
        message:
          "We could not delete this deposit right now. Please try again.",
      };
    }

    revalidatePath("/");

    return {
      status: "success",
      message: "Deposit deleted.",
    };
  } catch {
    return {
      status: "error",
      message:
        "Unable to reach the savings service right now. Please try again later.",
    };
  }
}
