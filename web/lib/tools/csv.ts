// Ported verbatim from legacy index.html's parseCsv() — handles BOM,
// auto-detects , ; \t delimiters from the first line, and respects quoted
// newlines/commas character-by-character.
export function parseCsv(text: string): string[][] {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  const firstLine = text.slice(0, text.indexOf("\n") > -1 ? text.indexOf("\n") : text.length);
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };
  let fq = false;
  for (const ch of firstLine) {
    if (ch === '"') fq = !fq;
    else if (!fq && counts[ch] !== undefined) counts[ch]++;
  }
  const delim = [",", ";", "\t"].reduce((a, b) => (counts[a] >= counts[b] ? a : b));

  const rows: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQuote = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuote && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else inQuote = !inQuote;
    } else if (ch === delim && !inQuote) {
      row.push(cur.trim());
      cur = "";
    } else if (ch === "\n" && !inQuote) {
      row.push(cur.trim());
      if (row.some((c) => c.length)) rows.push(row);
      row = [];
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.length || row.length) {
    row.push(cur.trim());
    if (row.some((c) => c.length)) rows.push(row);
  }
  return rows;
}
