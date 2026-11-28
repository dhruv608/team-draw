// Cleans one name: trims, drops trailing dots, gives each word a capital first letter.
export const tidy = (s: string) => s.trim().replace(/\.+$/, "").split(/\s+/).filter(Boolean)
  .map(w => w[0].toUpperCase() + w.slice(1)).join(" ");

// Repeated names become "Name (1)", "Name (2)" so two students with the same name stay apart.
function numberRepeats<T extends { name: string }>(list: T[]): T[] {
  const count = new Map<string, number>();
  list.forEach(s => count.set(s.name.toLowerCase(), (count.get(s.name.toLowerCase()) ?? 0) + 1));
  const seen = new Map<string, number>();
  return list.map(s => {
    const k = s.name.toLowerCase();
    if ((count.get(k) ?? 0) < 2) return s;
    const i = (seen.get(k) ?? 0) + 1; seen.set(k, i);
    return { ...s, name: `${s.name} (${i})` };
  });
}

// Names typed or pasted: one per line or separated by commas (tabs from Excel work too).
export function parseNames(text: string): string[] {
  return numberRepeats(text.split(/\r?\n|,|\t/).map(tidy).filter(Boolean).map(name => ({ name }))).map(s => s.name);
}

export type ParsedStudent = { name: string; girl: boolean };
export const CSV_SAMPLE = "name,gender\nAarav Sharma,M\nDiya Patel,F\nKabir Singh,M\n";

/* The CSV format: a header row "name,gender", then one student per row. gender is F or M
   (also female/male/girl/boy); it can be left empty and is used only to balance teams. */
export function parseCsv(text: string): { students: ParsedStudent[]; error?: string } {
  const rows = text.replace(/^﻿/, "").split(/\r?\n/).map(splitCsvLine).filter(r => r.some(c => c.trim()));
  if (!rows.length) return { students: [], error: "The file is empty" };
  const head = rows[0].map(c => c.trim().toLowerCase());
  const ni = head.findIndex(h => h === "name" || h === "student name" || h === "student");
  if (ni < 0) return { students: [], error: 'The first row must be the header "name,gender"' };
  const gi = head.findIndex(h => h === "gender" || h === "sex");
  const students = rows.slice(1)
    .map(r => ({ name: tidy(r[ni] ?? ""), girl: gi >= 0 && /^(f|female|girl)$/i.test((r[gi] ?? "").trim()) }))
    .filter(s => s.name);
  return { students: numberRepeats(students) };
}

// one CSV line, with "quoted, values" allowed
function splitCsvLine(line: string): string[] {
  const out: string[] = []; let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}
