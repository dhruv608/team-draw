"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { CSV_SAMPLE, parseCsv, parseNames, type ParsedStudent } from "@/lib/names";

// Saves a class list only. Draws are made from it later, from the home page.
export default function NewBatch() {
  const [name, setName] = useState("");
  const [method, setMethod] = useState<"csv" | "type">("csv");
  const [typed, setTyped] = useState("");
  const [typedGirls, setTypedGirls] = useState("");
  const [csv, setCsv] = useState<{ file: string; students: ParsedStudent[]; error?: string } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const students: ParsedStudent[] = useMemo(() => {
    if (method === "csv") return csv?.students ?? [];
    const girls = new Set(parseNames(typedGirls).map(n => n.toLowerCase()));
    return parseNames(typed).map(n => ({ name: n, girl: girls.has(n.toLowerCase()) }));
  }, [method, csv, typed, typedGirls]);

  function readCsv(f: File | undefined) {
    if (!f) return;
    setErr("");
    const r = new FileReader();
    r.onload = () => setCsv({ file: f.name, ...parseCsv(String(r.result ?? "")) });
    r.onerror = () => setCsv({ file: f.name, students: [], error: "Could not read the file" });
    r.readAsText(f);
  }
  function downloadSample() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([CSV_SAMPLE], { type: "text/csv" }));
    a.download = "students-sample.csv"; a.click(); URL.revokeObjectURL(a.href);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setErr("Give the batch a name");
    if (method === "csv" && csv?.error) return setErr(csv.error);
    if (students.length < 2) return setErr(method === "csv" ? "Upload a CSV with at least 2 students" : "Add at least 2 names");
    setErr(""); setBusy(true);
    const res = await fetch("/api/batches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.trim(), students }) });
    const data = await res.json().catch(() => ({}));
    if (res.ok) { location.href = `/batches/${data.id}`; return; }
    setErr(data.error ?? "Could not save"); setBusy(false);
  }

  return (
    <form className="wz" onSubmit={save} noValidate>
      <div className="wz-top"><Link href="/">← Cancel</Link><span /></div>
      <section className="wz-step">
        <h1>New batch</h1>
        <p className="wz-sub">Save a class list once, then start draws from it any time.</p>

        <label className="fl">
          <span>Batch name</span>
          <input autoFocus maxLength={60} placeholder="P27 Batch" value={name} onChange={e => { setName(e.target.value); setErr(""); }} />
        </label>

        {method === "csv" ? (
          <div className="fl">
            <span>Student list</span>
            <div
              className={`drop${csv && !csv.error ? " ok" : ""}`} role="button" tabIndex={0}
              onClick={() => fileRef.current?.click()}
              onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileRef.current?.click(); } }}
              onDragOver={e => e.preventDefault()}
              onDrop={e => { e.preventDefault(); readCsv(e.dataTransfer.files[0]); }}
            >
              {csv
                ? <><b>{csv.error ? csv.file : `${csv.students.length} students`}</b><small>{csv.error ?? `${csv.file} · choose another file`}</small></>
                : <><b>Upload CSV</b><small>Click or drop a file</small></>}
            </div>
            <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={e => readCsv(e.target.files?.[0])} />
            <p className="note">
              Columns: <code>name</code>, <code>gender</code> (M/F, optional).{" "}
              <button type="button" className="link" onClick={downloadSample}>Sample file</button>
              {" · "}
              <button type="button" className="link" onClick={() => setMethod("type")}>Type names instead</button>
            </p>
          </div>
        ) : (
          <>
            <label className="fl">
              <span>Student names</span>
              <textarea spellCheck={false} placeholder="Aarav Sharma, Diya Patel, Kabir Singh" value={typed} onChange={e => { setTyped(e.target.value); setErr(""); }} />
              <small>Commas or new lines.{students.length > 0 && ` ${students.length} students.`}{" "}
                <button type="button" className="link" onClick={() => setMethod("csv")}>Upload a CSV instead</button>
              </small>
            </label>
            <label className="fl">
              <span>Female students <em>optional</em></span>
              <textarea className="short" spellCheck={false} placeholder="Diya Patel" value={typedGirls} onChange={e => setTypedGirls(e.target.value)} />
              <small>Used to balance teams. You can also set gender later on the batch page.</small>
            </label>
          </>
        )}
      </section>

      <div className="wz-foot">
        <div className="wz-foot-in">
          <span />
          <span className="wz-msg" role={err ? "alert" : undefined}>
            {err ? <span className="bad">{err}</span> : students.length > 0 ? <><b>{students.length}</b> students</> : null}
          </span>
          <button className="primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save batch"}</button>
        </div>
      </div>
    </form>
  );
}
