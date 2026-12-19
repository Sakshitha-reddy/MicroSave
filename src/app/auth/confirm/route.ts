import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>(["email", "signup"]);
const MAX_TOKEN_HASH_LENGTH = 512;

function isAllowedOtpType(value: string): value is EmailOtpType {
  return ALLOWED_OTP_TYPES.has(value);
}

function buildLoginRedirect(
  request: NextRequest,
  paramName: "confirmed" | "error",
  paramValue: string
) {
  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = "/login";
  redirectUrl.search = "";
  redirectUrl.searchParams.set(paramName, paramValue);

  const response = NextResponse.redirect(redirectUrl);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash")?.trim();
  const rawType = request.nextUrl.searchParams.get("type")?.trim();

  if (
    !tokenHash ||
    tokenHash.length > MAX_TOKEN_HASH_LENGTH ||
    !rawType ||
    !isAllowedOtpType(rawType)
  ) {
    return buildLoginRedirect(request, "error", "confirmation_failed");
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      type: rawType,
      token_hash: tokenHash,
    });

    if (!error) {
      return buildLoginRedirect(request, "confirmed", "true");
    }
  } catch {
    // Fall through to the safe error redirect without exposing internals.
  }

  return buildLoginRedirect(request, "error", "confirmation_failed");
}
