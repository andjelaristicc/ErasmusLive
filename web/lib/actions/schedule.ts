"use server";

import { revalidatePath } from "next/cache";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { ActivitySchema } from "@/lib/validation";

export async function generateDays(exchangeId: string) {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { count } = await supabase
    .from("days")
    .select("id", { count: "exact", head: true })
    .eq("exchange_id", exchangeId);
  if (count && count > 0) return; // already generated — idempotent no-op

  const { data: exchange } = await supabase
    .from("exchanges")
    .select("start_date, end_date")
    .eq("id", exchangeId)
    .maybeSingle();
  if (!exchange) return;

  const start = new Date(`${exchange.start_date}T00:00:00Z`);
  const end = new Date(`${exchange.end_date}T00:00:00Z`);
  const rows = [];
  let dayNumber = 1;
  for (let d = start; d <= end; d = new Date(d.getTime() + 86400000)) {
    rows.push({
      org_id: membership.orgId,
      exchange_id: exchangeId,
      date: d.toISOString().slice(0, 10),
      day_number: dayNumber++,
    });
  }

  await supabase.from("days").insert(rows);
  revalidatePath(`/exchanges/${exchangeId}/schedule`);
  revalidatePath(`/exchanges/${exchangeId}`);
}

type ActivityInput = {
  dayId: string;
  title: string;
  description?: string;
  location?: string;
  start_time: string;
  end_time?: string;
};

function revalidateSchedule(exchangeId: string) {
  revalidatePath(`/exchanges/${exchangeId}/schedule`);
  revalidatePath(`/exchanges/${exchangeId}`);
}

export async function createActivity(
  exchangeId: string,
  input: ActivityInput,
): Promise<{ error?: string; id?: string }> {
  const membership = await requireActiveMembership();

  const validated = ActivitySchema.safeParse(input);
  if (!validated.success) {
    return { error: validated.error.issues[0]?.message ?? "Invalid activity." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("activities")
    .insert({
      ...validated.data,
      org_id: membership.orgId,
      exchange_id: exchangeId,
      day_id: input.dayId,
    })
    .select("id")
    .single();

  if (error) {
    console.error("[createActivity]", error);
    return { error: "Could not add activity. Try again." };
  }

  revalidateSchedule(exchangeId);
  return { id: data.id };
}

export async function updateActivity(
  activityId: string,
  exchangeId: string,
  input: ActivityInput,
): Promise<{ error?: string }> {
  await requireActiveMembership();

  const validated = ActivitySchema.safeParse(input);
  if (!validated.success) {
    return { error: validated.error.issues[0]?.message ?? "Invalid activity." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("activities")
    .update({ ...validated.data, day_id: input.dayId })
    .eq("id", activityId);

  if (error) {
    console.error("[updateActivity]", error);
    return { error: "Could not save changes. Try again." };
  }

  revalidateSchedule(exchangeId);
  return {};
}

/** Drag-to-reschedule: just the timing/day, no form validation needed since values come from the grid's own snapping logic. */
export async function moveActivity(
  activityId: string,
  exchangeId: string,
  input: { dayId: string; start_time: string; end_time: string },
): Promise<{ error?: string }> {
  await requireActiveMembership();
  const supabase = await createClient();

  const { error } = await supabase
    .from("activities")
    .update({ day_id: input.dayId, start_time: input.start_time, end_time: input.end_time })
    .eq("id", activityId);

  if (error) {
    console.error("[moveActivity]", error);
    return { error: "Could not reschedule. Try again." };
  }

  revalidateSchedule(exchangeId);
  return {};
}

export async function deleteActivity(activityId: string, exchangeId: string) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("activities").delete().eq("id", activityId);
  revalidateSchedule(exchangeId);
}

export async function assignStaff(
  activityId: string,
  exchangeId: string,
  orgMemberId: string,
): Promise<{ warning?: string }> {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: activity } = await supabase
    .from("activities")
    .select("start_time, end_time, day_id")
    .eq("id", activityId)
    .maybeSingle();

  let warning: string | undefined;

  if (activity) {
    const { data: otherAssignments } = await supabase
      .from("activity_staff")
      .select("activity_id, activities(title, start_time, end_time, day_id)")
      .eq("org_member_id", orgMemberId)
      .neq("activity_id", activityId);

    const sameDayOverlap = (otherAssignments ?? []).find((a) => {
      const other = a.activities as unknown as {
        title: string;
        start_time: string;
        end_time: string | null;
        day_id: string;
      } | null;
      if (!other || other.day_id !== activity.day_id) return false;
      const otherEnd = other.end_time ?? "23:59:59";
      const thisEnd = activity.end_time ?? "23:59:59";
      return other.start_time < thisEnd && otherEnd > activity.start_time;
    });

    if (sameDayOverlap) {
      const other = sameDayOverlap.activities as unknown as { title: string };
      warning = `This person is already assigned to "${other.title}" at an overlapping time that day.`;
    }
  }

  const { error } = await supabase
    .from("activity_staff")
    .insert({ org_id: membership.orgId, exchange_id: exchangeId, activity_id: activityId, org_member_id: orgMemberId });

  if (error && error.code !== "23505") {
    console.error("[assignStaff]", error);
  }

  revalidateSchedule(exchangeId);
  return { warning };
}

export async function unassignStaff(activityId: string, exchangeId: string, orgMemberId: string) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase
    .from("activity_staff")
    .delete()
    .eq("activity_id", activityId)
    .eq("org_member_id", orgMemberId);
  revalidateSchedule(exchangeId);
}
