import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard", "/onboarding", "/settings"];

/**
 * Optimistic session refresh + auth redirect, run from the top-level
 * proxy.ts on every request. Only checks session *existence* here —
 * org-membership checks (e.g. "do they belong to an active org") happen
 * in the (dashboard) layout via lib/dal.ts, not here, since that needs a
 * DB round trip and proxy.ts is meant to stay cheap (see Next.js auth guide).
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims() verifies the JWT locally (this project uses asymmetric
  // signing keys) instead of a network round trip to the Auth server on
  // every single request the way getUser() does — this runs on every
  // request, so that round trip was costing real latency app-wide.
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const user = !claimsError && claimsData ? claimsData.claims : null;

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((p) => path.startsWith(p));

  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  if ((path === "/login" || path === "/signup") && user) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return response;
}
