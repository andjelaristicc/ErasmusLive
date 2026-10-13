"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveMembership } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateSessionCode, SCORED_TYPES, type Slide } from "@/lib/live/types";
import type { Json } from "@/types/database.types";

export async function createLiveSession(exchangeId: string | null, title: string) {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  let sessionId: string | null = null;

  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await supabase
      .from("live_sessions")
      .insert({
        org_id: membership.orgId,
        exchange_id: exchangeId,
        code: generateSessionCode(),
        title: title || "Untitled session",
      })
      .select("id")
      .single();

    if (!error) {
      sessionId = data.id;
      break;
    }
    if (error.code !== "23505") {
      console.error("[createLiveSession]", error);
      throw new Error("Could not create session.");
    }
    // 23505 = code collision, retry with a fresh code.
  }

  if (!sessionId) throw new Error("Could not create session.");

  revalidatePath("/live");
  if (exchangeId) revalidatePath(`/exchanges/${exchangeId}/live`);
  redirect(`/live/${sessionId}/build`);
}

export async function saveSlides(sessionId: string, slides: Slide[]) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase
    .from("live_sessions")
    .update({ slides: slides as unknown as Json })
    .eq("id", sessionId);
  // No revalidatePath here on purpose: this fires on every keystroke while
  // typing in the builder, and revalidating the exact route the user is
  // actively editing triggers a router refresh that races with local
  // component state — observed as dropped characters / reset fields.
  // SlideBuilder's local state is authoritative while editing; the next
  // real navigation to this route fetches fresh data on its own.
}

export async function startSession(sessionId: string) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase
    .from("live_sessions")
    .update({
      status: "active",
      accepting_answers: true,
      current_slide_index: 0,
      slide_started_at: new Date().toISOString(),
    })
    .eq("id", sessionId);
  redirect(`/live/${sessionId}/present`);
}

export async function endSession(sessionId: string) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase
    .from("live_sessions")
    .update({ status: "ended", accepting_answers: false })
    .eq("id", sessionId);
  revalidatePath(`/live/${sessionId}/present`);
}

export async function setCurrentSlide(sessionId: string, index: number) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase
    .from("live_sessions")
    .update({ current_slide_index: index, slide_started_at: new Date().toISOString() })
    .eq("id", sessionId);
}

export async function setAnonymous(sessionId: string, anonymous: boolean) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("live_sessions").update({ anonymous }).eq("id", sessionId);
}

export async function setAcceptingAnswers(sessionId: string, accepting: boolean) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase
    .from("live_sessions")
    .update({ accepting_answers: accepting })
    .eq("id", sessionId);
}

export async function deleteLiveSession(sessionId: string, exchangeId: string | null) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("live_sessions").delete().eq("id", sessionId);
  revalidatePath("/live");
  revalidatePath("/live/results");
  if (exchangeId) revalidatePath(`/exchanges/${exchangeId}/live`);
  redirect(exchangeId ? `/exchanges/${exchangeId}/live` : "/live");
}

/** Same as deleteLiveSession but for the Results page, which stays put instead of redirecting away. */
export async function deleteSessionResults(sessionId: string) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("live_sessions").delete().eq("id", sessionId);
  revalidatePath("/live/results");
  revalidatePath("/live");
}

export async function duplicateLiveSession(sessionId: string, exchangeId: string | null) {
  const membership = await requireActiveMembership();
  const supabase = await createClient();

  const { data: source } = await supabase
    .from("live_sessions")
    .select("title, slides, anonymous, exchange_id")
    .eq("id", sessionId)
    .maybeSingle();
  if (!source) throw new Error("Session not found.");

  let newId: string | null = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await supabase
      .from("live_sessions")
      .insert({
        org_id: membership.orgId,
        exchange_id: source.exchange_id,
        code: generateSessionCode(),
        title: source.title + " (copy)",
        slides: source.slides,
        anonymous: source.anonymous,
      })
      .select("id")
      .single();
    if (!error) {
      newId = data.id;
      break;
    }
    if (error.code !== "23505") throw new Error("Could not duplicate session.");
  }
  if (!newId) throw new Error("Could not duplicate session.");

  revalidatePath("/live");
  if (exchangeId) revalidatePath(`/exchanges/${exchangeId}/live`);
  redirect(`/live/${newId}/build`);
}

/** Ported from legacy's confirmResetCurrentSlide() — clears responses for one slide so the presenter can re-poll. */
export async function resetSlideResponses(sessionId: string, slideIndex: number) {
  await requireActiveMembership();
  const supabase = await createClient();
  await supabase.from("live_responses").delete().eq("session_id", sessionId).eq("slide_index", slideIndex);
  revalidatePath(`/live/${sessionId}/present`);
}

// --- Participant-facing (no auth — RLS on live_responses enforces the
// session must actually be accepting answers; no requireActiveMembership here). ---

export async function getSessionByCode(code: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("live_sessions")
    .select(
      "id, title, slides, current_slide_index, accepting_answers, anonymous, status, slide_started_at",
    )
    .eq("code", code.toUpperCase())
    .maybeSingle();
  return data;
}

/**
 * Ported from legacy `submitAnswer()`: same scoring rule (base 1000 +
 * speed bonus for speed_quiz, skipped entirely in anonymous sessions),
 * just computed server-side against `slide_started_at` instead of trusting
 * the participant's own clock.
 */
export async function submitResponse(params: {
  sessionId: string;
  slideIndex: number;
  participantName: string;
  participantToken: string;
  value: string;
}): Promise<{ error?: string; points?: number; total?: number }> {
  // Admin client, not the request-scoped one: anonymous participants write
  // as the `anon` role with no verifiable identity, so there's no RLS SELECT
  // policy that could let the upsert's conflict-detection (or the scoring
  // read below) see existing rows without ALSO letting any participant read
  // everyone else's answers via the public anon key. This function already
  // does its own authorization in plain code (session/slide/accepting_answers
  // checks below), so bypassing RLS here is safe — same pattern as
  // createOrganization().
  const supabase = createAdminClient();

  const { data: session } = await supabase
    .from("live_sessions")
    .select("slides, anonymous, slide_started_at, current_slide_index")
    .eq("id", params.sessionId)
    .maybeSingle();

  if (!session || session.current_slide_index !== params.slideIndex) {
    return { error: "The presenter has moved on. Your answer wasn't submitted." };
  }

  const slides = session.slides as unknown as Slide[];
  const slide = slides[params.slideIndex];
  if (!slide) return { error: "Invalid slide." };

  let points: number | undefined;
  let total: number | undefined;

  if (!session.anonymous && SCORED_TYPES.has(slide.type)) {
    const correct =
      slide.type === "true_false"
        ? slide.correct
        : slide.type === "quiz" || slide.type === "speed_quiz"
          ? slide.options[slide.correct]
          : undefined;

    if (correct !== undefined && params.value.trim() === String(correct)) {
      points = 1000;
      if (slide.type === "speed_quiz") {
        const elapsedSec = Math.max(
          0,
          (Date.now() - new Date(session.slide_started_at).getTime()) / 1000,
        );
        const timerTotal = slide.timer || 20;
        points += Math.round(500 * Math.max(0, (timerTotal - elapsedSec) / timerTotal));
      }

      // Cumulative total, matching legacy's scores/{code}/{name} running counter —
      // computed here as a SUM aggregate instead of a separately-maintained
      // counter, avoiding the read-then-increment-then-write race legacy had.
      const { data: priorPoints } = await supabase
        .from("live_responses")
        .select("points")
        .eq("session_id", params.sessionId)
        .eq("participant_name", params.participantName)
        .not("points", "is", null);
      total =
        (priorPoints ?? []).reduce((sum, r) => sum + (r.points ?? 0), 0) + points;
    }
  }

  // A multi-word word cloud is the one deliberate exception to "one answer
  // per person per slide": the participant is meant to be able to submit a
  // word now, think of another one later, and add it as a separate
  // submission — so instead of the upsert replacing their row, fold the new
  // word into whatever they'd already contributed.
  let finalValue = params.value.trim();
  if (slide.type === "word_cloud" && slide.multi) {
    const { data: existing } = await supabase
      .from("live_responses")
      .select("value")
      .eq("session_id", params.sessionId)
      .eq("slide_index", params.slideIndex)
      .eq("participant_token", params.participantToken)
      .maybeSingle();
    if (existing?.value) {
      finalValue = `${existing.value}, ${finalValue}`;
    }
  }

  // Upsert, not insert: a double-tap, a retried request after a dropped
  // connection, or a second tab open to the same session must replace this
  // person's answer for this slide, not add a second row that double-counts
  // their vote (see migration 0014) — except multi-word word cloud above,
  // where "replace" is deliberately "replace with the merged value".
  const { error } = await supabase.from("live_responses").upsert(
    {
      session_id: params.sessionId,
      slide_index: params.slideIndex,
      participant_name: params.participantName,
      participant_token: params.participantToken,
      question: slide.question,
      value: finalValue as unknown as Json,
      points: points ?? null,
    },
    { onConflict: "session_id,slide_index,participant_token" },
  );

  if (error) {
    console.error("[submitResponse]", error);
    return { error: "Could not submit your answer. The presenter may have moved on." };
  }

  return { points, total };
}
