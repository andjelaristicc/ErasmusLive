import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * getClaims() verifies the JWT locally (this project uses asymmetric
 * signing keys, confirmed against its JWKS endpoint) instead of making a
 * network round trip to the Auth server on every single call the way
 * getUser() does. Since requireActiveMembership() runs on every page load
 * *and* every server action, that round trip (measured ~200-350ms against
 * this project) was the single biggest source of "everything feels slow."
 * Only `id`/`email` are used anywhere in this app, so the narrower return
 * shape is a safe swap.
 */
export const getUser = cache(async (): Promise<{ id: string; email: string | null } | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
});

export const requireUser = cache(async () => {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
});

export type ActiveMembership = {
  orgId: string;
  orgName: string;
  orgSlug: string;
  role: "owner" | "admin" | "staff";
};

/**
 * The signed-in user's one active organization membership (product decision:
 * one active org per user), or null if they haven't created/joined one yet.
 */
export const getActiveMembership = cache(async (): Promise<ActiveMembership | null> => {
  const user = await getUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data } = await supabase
    .from("org_members")
    .select("org_id, role, organizations(name, slug)")
    .eq("user_id", user.id)
    .eq("status", "active")
    .maybeSingle();

  if (!data || !data.organizations) return null;

  return {
    orgId: data.org_id,
    orgName: data.organizations.name,
    orgSlug: data.organizations.slug,
    role: data.role as ActiveMembership["role"],
  };
});

export const requireActiveMembership = cache(async () => {
  await requireUser();
  const membership = await getActiveMembership();
  if (!membership) redirect("/onboarding");
  return membership;
});
