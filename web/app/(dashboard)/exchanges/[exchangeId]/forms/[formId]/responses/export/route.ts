import { requireActiveMembership, requireUser } from "@/lib/dal";
import { createClient } from "@/lib/supabase/server";
import { getForm } from "@/lib/actions/application-forms";
import { buildQuestionColumns, formatAnswerForDisplay } from "@/lib/applications/format-answer";
import { toCsv } from "@/lib/utils/csv";
import type { Question } from "@/lib/applications/types";
import type { Json } from "@/types/database.types";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ exchangeId: string; formId: string }> },
) {
  const { formId } = await params;
  const membership = await requireActiveMembership();
  const user = await requireUser();
  const supabase = await createClient();

  const [{ data: applications }, form] = await Promise.all([
    supabase
      .from("applications")
      .select(
        "id, applicant_name, applicant_email, status, is_minor, flagged, answers, submitted_at, reviewed_at, decision_notes",
      )
      .eq("application_form_id", formId)
      .is("deleted_at", null)
      .order("submitted_at", { ascending: true }),
    getForm(formId),
  ]);

  const questions = (form.questions as unknown as Question[]) ?? [];
  const fileQuestionIds = questions.filter((q) => q.type === "file_upload").map((q) => q.id);

  const ids = (applications ?? []).map((a) => a.id);
  const { data: documents } =
    fileQuestionIds.length && ids.length
      ? await supabase
          .from("application_documents")
          .select("application_id, question_id, file_name")
          .in("application_id", ids)
          .in("question_id", fileQuestionIds)
          .is("deleted_at", null)
      : { data: [] };

  const filesByApplicationAndQuestion = new Map<string, string[]>();
  for (const d of documents ?? []) {
    const key = `${d.application_id}:${d.question_id}`;
    const list = filesByApplicationAndQuestion.get(key) ?? [];
    list.push(d.file_name);
    filesByApplicationAndQuestion.set(key, list);
  }

  const format = new URL(request.url).searchParams.get("format") ?? "csv";

  // Export is itself a read of applicant data, so it's logged too — one row
  // per application included, same "deliberate, logged act" rule as
  // reveal/download.
  if (applications && applications.length > 0) {
    await supabase.from("application_access_log").insert(
      applications.map((a) => ({
        application_id: a.id,
        org_id: membership.orgId,
        actor_user_id: user.id,
        action: "exported" as const,
      })),
    );
  }

  if (format === "json") {
    const json = JSON.stringify({ exported: new Date().toISOString(), applications: applications ?? [] }, null, 2);
    return new Response(json, {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="responses.json"`,
      },
    });
  }

  const questionColumns = buildQuestionColumns(questions);
  // Generic forms never collect an applicant identity (see submitApplication)
  // — Name/Email/Minor would just be permanently blank/false, which is both
  // clutter and actively misleading for tools (like the Music & Movie Quiz)
  // that auto-detect a "name" column by header text: a blank "Name" column
  // ahead of a real "Your name" question would win that guess every time.
  const isGeneric = form.kind === "generic";

  const rows = (applications ?? []).map((a, i) => {
    const answers = (a.answers ?? {}) as Record<string, Json>;
    const row: Record<string, unknown> = isGeneric
      ? {
          Response: `#${i + 1}`,
          Status: a.status,
          Flagged: a.flagged ? "yes" : "no",
          Submitted: a.submitted_at,
          Reviewed: a.reviewed_at ?? "",
          Notes: a.decision_notes ?? "",
        }
      : {
          Name: a.applicant_name ?? "",
          Email: a.applicant_email ?? "",
          Status: a.status,
          Flagged: a.flagged ? "yes" : "no",
          Minor: a.is_minor ? "yes" : "no",
          Submitted: a.submitted_at,
          Reviewed: a.reviewed_at ?? "",
          Notes: a.decision_notes ?? "",
        };
    for (const { id, header } of questionColumns) {
      const question = questions.find((q) => q.id === id)!;
      row[header] =
        question.type === "file_upload"
          ? (filesByApplicationAndQuestion.get(`${a.id}:${id}`) ?? []).join("; ")
          : formatAnswerForDisplay(question, answers[id]);
    }
    return row;
  });

  const csv = toCsv(rows, [
    ...(isGeneric
      ? [{ key: "Response", label: "Response" }]
      : [
          { key: "Name", label: "Name" },
          { key: "Email", label: "Email" },
        ]),
    { key: "Status", label: "Status" },
    { key: "Flagged", label: "Flagged" },
    ...(isGeneric ? [] : [{ key: "Minor", label: "Minor" }]),
    { key: "Submitted", label: "Submitted" },
    { key: "Reviewed", label: "Reviewed" },
    { key: "Notes", label: "Notes" },
    ...questionColumns.map((c) => ({ key: c.header, label: c.header })),
  ]);

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="responses.csv"`,
    },
  });
}
