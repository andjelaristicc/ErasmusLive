// One-off script: turns the exported Firebase Realtime Database JSON into
// (1) a readable CSV of every real response ever recorded, and (2) a SQL
// file that recreates the real slide decks + the table-tennis tournament
// inside the new Supabase schema. Run once with `node scripts/recover-firebase-data.mjs`.
import { readFileSync, writeFileSync } from "fs";

const data = JSON.parse(
  readFileSync("erasmuslive-a549b-default-rtdb-export (1).json", "utf8"),
);

// ---------- 1. Responses CSV ----------
const runNameByCode = {};
for (const [code, meta] of Object.entries(data.library.runs ?? {})) {
  runNameByCode[code] = meta.name;
}

const csvRows = [["session_name", "session_code", "slide_index", "question", "slide_type", "participant_name", "value", "timestamp"]];
for (const [code, slideBuckets] of Object.entries(data.responses ?? {})) {
  const sessionName = runNameByCode[code] ?? "(untitled)";
  for (const bucket of slideBuckets ?? []) {
    if (!bucket) continue;
    for (const r of Object.values(bucket)) {
      const ts = r.ts ? new Date(r.ts).toISOString() : "";
      const row = [sessionName, code, r.slideIndex, r.question, r.slideType, r.name, String(r.value ?? "").replaceAll("\n", " "), ts];
      csvRows.push(row);
    }
  }
}
function csvEscape(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
const csv = csvRows.map((row) => row.map(csvEscape).join(",")).join("\n");
writeFileSync("firebase-recovery/responses-export.csv", csv);
console.log(`Wrote responses-export.csv (${csvRows.length - 1} responses)`);

// ---------- 2. SQL: recreate real slide decks as live_sessions ----------
function sqlString(v) {
  return `'${String(v).replaceAll("'", "''")}'`;
}

const deckInserts = [];
for (const [id, s] of Object.entries(data.library.sessions ?? {})) {
  const slides = s.slides ?? [];
  if (!slides.length) continue; // skip empty test shells
  const mappedSlides = slides.map((slide) => ({ ...slide, id: String(slide.id) }));
  const title = s.name?.trim() || "Untitled";
  deckInserts.push(
    `insert into live_sessions (org_id, exchange_id, code, title, slides, status)\n` +
      `values ('<ORG_ID>', null, upper(substr(md5(random()::text), 1, 6)), ${sqlString(title)}, ${sqlString(JSON.stringify(mappedSlides))}::jsonb, 'draft');`,
  );
}

// ---------- 3. SQL: recreate the table-tennis tournament as a tool_instances row ----------
const tt = data.tournaments?.table_tennis;
let ttInsert = "";
if (tt?.rounds?.length) {
  const players = (tt.rounds[0] ?? [])
    .flatMap((m) => [m.p1, m.p2])
    .filter((p) => p && p !== "BYE");
  const ttData = {
    phase: "bracket",
    players,
    draftPairs: [],
    rounds: tt.rounds,
    currentRound: tt.currentRound ?? 0,
    roundNames: tt.roundNames ?? [],
  };
  ttInsert =
    `insert into tool_instances (org_id, exchange_id, tool_type, title, data)\n` +
    `values ('<ORG_ID>', null, 'table_tennis', 'Recovered tournament', ${sqlString(JSON.stringify(ttData))}::jsonb);`;
}

const sql = `-- Recovered from the legacy Firebase export.
-- Before running: find your org's id —
--   select id, name, slug from organizations;
-- then find-and-replace every "<ORG_ID>" below with that id (keep the quotes).
-- Run the statements below in the Supabase SQL Editor.

${deckInserts.join("\n\n")}

${ttInsert}
`;
writeFileSync("firebase-recovery/recovered-live-sessions.sql", sql);
console.log(`Wrote recovered-live-sessions.sql (${deckInserts.length} decks${ttInsert ? " + 1 tournament" : ""})`);
