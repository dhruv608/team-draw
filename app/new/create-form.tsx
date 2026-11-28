"use client";
import Link from "next/link";
import { useMemo, useState } from "react";

export type BatchOption = {
  id: number; name: string; drawCount: number;
  students: { id: number; name: string }[];
  last: { name: string; teamCount: number; absentIds: number[] } | null;
};

const suggestTeams = (n: number) => Math.max(2, Math.round(n / 5.5));

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong");
  return data;
}

export default function CreateForm({ batches, initialBatch }: { batches: BatchOption[]; initialBatch?: number }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [batchId, setBatchId] = useState(initialBatch ?? batches[0]?.id ?? 0);
  const [absent, setAbsent] = useState<Set<number>>(new Set());
  const [teams, setTeams] = useState(6);
  const [search, setSearch] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const batch = batches.find(b => b.id === batchId);
  // the class list the attendance step shows, A to Z
  const roster = useMemo(
    () => [...(batch?.students ?? [])].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" })),
    [batch],
  );
  const present = roster.length - roster.filter(s => absent.has(s.id)).length;
  const t = Math.max(2, Math.min(teams || 2, Math.max(2, present)));
  const per = Math.floor(present / t), extra = present % t;
  const sizes = extra ? `${per}–${per + 1}` : `${per}`;
  const q = search.trim().toLowerCase();
  const shown = q ? roster.filter(s => s.name.toLowerCase().includes(q)) : roster;

  if (!batches.length) {
    return (
      <div className="wz">
        <div className="wz-top"><Link href="/">← Home</Link><span /></div>
        <section className="wz-step">
          <h1>Add a batch first</h1>
          <p className="wz-sub">A draw picks teams from a saved class list.</p>
          <div><Link className="btn primary" href="/batches/new">New batch</Link></div>
        </section>
      </div>
    );
  }

  function next() {
    if (step === 1 && !name.trim()) { setErr("Give the draw a name"); return; }
    if (step === 2 && !batch) { setErr("Choose a batch"); return; }
    setErr("");
    if (step === 2 && batch) {
      setAbsent(new Set()); setSearch("");
      setTeams(batch.last?.teamCount ?? suggestTeams(batch.students.length));
    }
    setStep(step + 1);
  }
  function copyLast() {
    if (!batch?.last) return;
    setTeams(batch.last.teamCount); setAbsent(new Set(batch.last.absentIds));
  }
  function toggle(id: number) {
    setAbsent(a => { const x = new Set(a); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  }
  async function create() {
    setErr(""); setBusy(true);
    try {
      const { slug } = await post("/api/draws", { name: name.trim(), batchId, teamCount: t, absentIds: [...absent] });
      location.href = `/d/${slug}`;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong"); setBusy(false);
    }
  }

  return (
    <form className="wz" onSubmit={e => { e.preventDefault(); if (step < 3) next(); else create(); }} noValidate>
      <div className="wz-top">
        <Link href="/">← Cancel</Link>
        <span>Step {step} of 3</span>
      </div>
      <div className="wz-bar"><i style={{ width: `${(step / 3) * 100}%` }} /></div>

      {step === 1 && (
        <section className="wz-step">
          <h1>Name this draw</h1>
          <p className="wz-sub">Students see this name on the result link.</p>
          <input className="wz-big" autoFocus maxLength={80} placeholder="EDA Assignment Teams" aria-label="Draw name"
            value={name} onChange={e => { setName(e.target.value); setErr(""); }} />
        </section>
      )}

      {step === 2 && (
        <section className="wz-step">
          <h1>Choose the batch</h1>
          <p className="wz-sub">Need a new class list? <Link className="inl" href="/batches/new">Add a batch</Link> first.</p>
          <div className="opts" role="radiogroup" aria-label="Batch">
            {batches.map(b => (
              <button type="button" role="radio" aria-checked={b.id === batchId} key={b.id} onClick={() => { setBatchId(b.id); setErr(""); }}>
                <i aria-hidden="true" />
                <span className="o-name">{b.name}</span>
                <span className="o-meta">{b.students.length} students</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 3 && batch && (
        <section className="wz-step">
          <h1>Who&apos;s here today?</h1>
          <p className="wz-sub">{batch.name}: untick anyone absent.</p>

          <div className="tools">
            <div className="stepper" role="group" aria-label="Teams">
              <button type="button" aria-label="Fewer teams" onClick={() => setTeams(Math.max(2, t - 1))}>−</button>
              <span><b>{t}</b> teams</span>
              <button type="button" aria-label="More teams" onClick={() => setTeams(Math.min(40, t + 1))}>+</button>
            </div>
            <input className="search" type="search" placeholder="Search students" aria-label="Search students" value={search} onChange={e => setSearch(e.target.value)} />
            <div className="tools-r">
              {batch.last && <button type="button" className="link" onClick={copyLast}>Same as last draw</button>}
              {absent.size > 0 && <button type="button" className="link" onClick={() => setAbsent(new Set())}>Mark all present</button>}
            </div>
          </div>

          <div className="roster" role="group" aria-label="Attendance">
            {shown.map(s => {
              const on = !absent.has(s.id);
              return (
                <label key={s.id} className={on ? "" : "off"}>
                  <input type="checkbox" checked={on} onChange={() => toggle(s.id)} />
                  <span>{s.name}</span>
                </label>
              );
            })}
            {!shown.length && <p className="note">No student matches “{search}”.</p>}
          </div>
        </section>
      )}

      <div className="wz-foot">
        <div className="wz-foot-in">
          {step > 1 ? <button type="button" className="ghost" onClick={() => { setErr(""); setStep(step - 1); }}>Back</button> : <span />}
          <span className="wz-msg" role={err ? "alert" : undefined}>
            {err ? <span className="bad">{err}</span>
              : step === 3 ? <><b>{present}</b> present{absent.size > 0 && ` · ${absent.size} absent`} · {t} teams of {sizes}</> : null}
          </span>
          <button className="primary" type="submit" disabled={busy || (step === 3 && present < 2)}>
            {step < 3 ? "Continue" : busy ? "Creating…" : "Create draw"}
          </button>
        </div>
      </div>
    </form>
  );
}
