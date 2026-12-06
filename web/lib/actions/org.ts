"use server";

import { randomUUID } from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser, requireActiveMembership } from "@/lib/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendInviteEmail } from "@/lib/email/resend";
import { CreateOrgSchema, InviteSchema, type FormState } from "@/lib/validation";

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "") || "org"
  );
}

export async function createOrganization(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();

  const validated = CreateOrgSchema.safeParse({ name: formData.get("name") });
  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors as Record<string, string[]> };
  }

  const admin = createAdminClient();
  const base = slugify(validated.data.name);
  let slug = base;

  // Atomic-enough for MVP scale: try a few suffixes on collision rather than
  // a transaction, since this only runs once per new organization.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: org, error: orgError } = await admin
      .from("organizations")
      .insert({ name: validated.data.name, slug })
      .select("id")
      .single();

    if (orgError) {
      console.error("[createOrganization] org insert error:", orgError);
      if (orgError.code === "23505") {
        slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
        continue;
      }
      return { message: "Could not create organization. Try again." };
    }

    const { error: memberError } = await admin.from("org_members").insert({
      org_id: org.id,
      user_id: user.id,
      email: user.email,
      role: "owner",
      status: "active",
    });

    if (memberError) {
      console.error("[createOrganization] member insert error:", memberError);
      // Most likely: user already has an active org elsewhere (unique index).
      await admin.from("organizations").delete().eq("id", org.id);
      return {
        message:
          memberError.code === "23505"
            ? "Your account is already part of an organization."
            : "Could not finish setting up your organization.",
      };
    }

    break;
  }

  redirect("/dashboard");
}

export async function inviteMember(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const membership = await requireActiveMembership();

  if (membership.role !== "owner" && membership.role !== "admin") {
    return { message: "Only owners and admins can invite people." };
  }

  const validated = InviteSchema.safeParse({
    email: formData.get("email"),
    role: formData.get("role"),
  });
  if (!validated.success) {
    return { errors: validated.error.flatten().fieldErrors as Record<string, string[]> };
  }

  const admin = createAdminClient();
  const inviteToken = randomUUID();

  const { error } = await admin.from("org_members").insert({
    org_id: membership.orgId,
    invited_email: validated.data.email,
    role: validated.data.role,
    status: "pending",
    invite_token: inviteToken,
  });

  if (error) {
    return {
      message:
        error.code === "23505"
          ? "That person has already been invited."
          : "Could not send the invite.",
    };
  }

  try {
    await sendInviteEmail({
      to: validated.data.email,
      orgName: membership.orgName,
      inviteToken,
    });
  } catch (emailError) {
    console.error("[inviteMember] invite email failed to send:", emailError);
    return {
      message: `Invite created for ${validated.data.email}, but the email failed to send. Share the invite link manually for now.`,
    };
  }

  return { message: `Invite sent to ${validated.data.email}.` };
}

export type OrgRole = "owner" | "admin" | "staff";

export async function updateMemberRole(orgMemberId: string, role: OrgRole): Promise<{ error?: string }> {
  const membership = await requireActiveMembership();
  if (membership.role !== "owner" && membership.role !== "admin") {
    return { error: "Only owners and admins can change roles." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("org_members")
    .update({ role })
    .eq("id", orgMemberId)
    .eq("org_id", membership.orgId);

  if (error) {
    console.error("[updateMemberRole]", error);
    return { error: "Could not update role." };
  }

  revalidatePath("/staff");
  revalidatePath(`/staff/${orgMemberId}`);
  return {};
}

export async function removeMember(orgMemberId: string) {
  const membership = await requireActiveMembership();
  if (membership.role !== "owner" && membership.role !== "admin") return;

  const supabase = await createClient();
  await supabase
    .from("org_members")
    .update({ status: "removed" })
    .eq("id", orgMemberId)
    .eq("org_id", membership.orgId);

  revalidatePath("/staff");
  redirect("/staff");
}

export type MemberProfileInput = {
  full_name?: string;
  phone?: string;
  nationality?: string;
  dietary_restrictions?: string;
  allergies?: string;
  notes?: string;
};

export async function updateMemberProfile(
  orgMemberId: string,
  input: MemberProfileInput,
): Promise<{ error?: string }> {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  // Anyone can edit their own profile; only managers can edit someone else's.
  const { data: target } = await supabase
    .from("org_members")
    .select("user_id")
    .eq("id", orgMemberId)
    .eq("org_id", membership.orgId)
    .maybeSingle();
  if (!target) return { error: "Member not found." };

  const user = await requireUser();
  const isSelf = target.user_id === user.id;
  const isManager = membership.role === "owner" || membership.role === "admin";
  if (!isSelf && !isManager) return { error: "You can only edit your own profile." };

  const { error } = await supabase
    .from("org_members")
    .update({
      full_name: input.full_name?.trim() || null,
      phone: input.phone?.trim() || null,
      nationality: input.nationality?.trim() || null,
      dietary_restrictions: input.dietary_restrictions?.trim() || null,
      allergies: input.allergies?.trim() || null,
      notes: input.notes?.trim() || null,
    })
    .eq("id", orgMemberId);

  if (error) {
    console.error("[updateMemberProfile]", error);
    return { error: "Could not save profile." };
  }

  revalidatePath(`/staff/${orgMemberId}`);
  return {};
}

export type OrgProfileInput = {
  name: string;
  location?: string;
  country?: string;
  contact_email?: string;
  legal_controller_name?: string;
  legal_controller_address?: string;
};

export async function updateOrgProfile(input: OrgProfileInput): Promise<{ error?: string }> {
  const membership = await requireActiveMembership();
  if (membership.role !== "owner" && membership.role !== "admin") {
    return { error: "Only owners and admins can edit organization details." };
  }

  const name = input.name.trim();
  if (!name) return { error: "Organization name can't be empty." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("organizations")
    .update({
      name,
      location: input.location?.trim() || null,
      country: input.country?.trim() || null,
      contact_email: input.contact_email?.trim() || null,
      legal_controller_name: input.legal_controller_name?.trim() || null,
      legal_controller_address: input.legal_controller_address?.trim() || null,
    })
    .eq("id", membership.orgId);

  if (error) {
    console.error("[updateOrgProfile]", error);
    return { error: "Could not save organization details." };
  }

  revalidatePath("/settings/org");
  revalidatePath("/dashboard");
  return {};
}

export async function acceptInvite(token: string): Promise<{ message: string }> {
  const user = await requireUser();
  const admin = createAdminClient();

  const { data: invite } = await admin
    .from("org_members")
    .select("id, invited_email")
    .eq("invite_token", token)
    .eq("status", "pending")
    .maybeSingle();

  if (!invite) {
    return { message: "This invite link is invalid or has already been used." };
  }

  if (invite.invited_email?.toLowerCase() !== user.email?.toLowerCase()) {
    return {
      message: `This invite was sent to ${invite.invited_email}. Log in with that email to accept it.`,
    };
  }

  const { error } = await admin
    .from("org_members")
    .update({ user_id: user.id, email: user.email, status: "active", invite_token: null })
    .eq("id", invite.id);

  if (error) {
    return {
      message:
        error.code === "23505"
          ? "Your account is already part of an organization."
          : "Could not accept the invite.",
    };
  }

  redirect("/dashboard");
}
