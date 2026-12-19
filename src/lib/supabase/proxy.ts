import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase auth session on incoming requests, keeps request and
 * response cookies synchronized, and forwards anti-cache headers provided by
 * `@supabase/ssr` v0.12.7+ so refreshed auth cookies are never cached.
 */
export async function updateSession(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error(
      "Missing Supabase environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are required."
    );
  }

  let supabaseResponse = NextResponse.next({ request });
  const appliedCookies = new Map<
    string,
    { name: string; value: string; options: CookieOptions }
  >();
  const responseHeaders = new Map<string, string>();

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          appliedCookies.set(name, { name, value, options });
        });

        supabaseResponse = NextResponse.next({ request });

        appliedCookies.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });

        Object.entries(headers).forEach(([key, value]) => {
          responseHeaders.set(key, value);
        });
        responseHeaders.forEach((value, key) => {
          supabaseResponse.headers.set(key, value);
        });
      },
    },
  });

  // Validate and refresh the session with the Supabase Auth server.
  // Do not rely on `getSession()` here.
  await supabase.auth.getUser();

  return supabaseResponse;
}
