"use client";
import Link from "next/link";
import { useState } from "react";

type Student = { id: number; name: string; isGirl: boolean; active: boolean };

async function call(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong");
  return data;
}

export default function BatchEditor({ id, name: initialName, drawCount, initial }: { id: number; name: string; drawCount: number; initial: Student[] }) {
  const [name, setName] = useState(initialName);
  const [renaming, setRenaming] = useState(false);
  const [students, setStudents] = useState(initial);
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [addNames, setAddNames] = useState("");
  const [addGirls, setAddGirls] = useState("");
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);

  const sortAZ = (l: Student[]) => [...l].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
  const active = sortAZ(students.filter(s => s.active));
  const removed = sortAZ(students.filter(s => !s.active));
  const q = search.trim().toLowerCase();
  const shown = q ? active.filter(s => s.name.toLowerCase().includes(q)) : active;
  const girls = active.filter(s => s.isGirl).length;

  const say = (text: string, bad = false) => setMsg({ text, bad });
  const put = (s: Student) => setStudents(l => l.map(x => (x.id === s.id ? s : x)));

  async function update(s: Student, change: Partial<Student>, done: string) {
    try { put(await call(`/api/students/${s.id}`, "PATCH", change)); say(done); }
    catch (e) { say((e as Error).message, true); }
  }
  async function saveName(s: Student) {
    const v = draft.trim();
    setEditing(null);
    if (!v || v === s.name) return;
    await update(s, { name: v }, "Name saved");
  }
  async function rename(e: React.FormEvent) {
    e.preventDefault();
    try { await call(`/api/batches/${id}`, "PATCH", { name }); setRenaming(false); say("Batch renamed"); }
    catch (er) { say((er as Error).message, true); }
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await call(`/api/batches/${id}/students`, "POST", { names: addNames, girls: addGirls });
      const before = students.filter(s => s.active).length;
      setStudents(r.students); setAddNames(""); setAddGirls(""); setAddOpen(false);
      const added = r.students.filter((s: Student) => s.active).length - before;
      say(`${added} added` + (r.already.length ? ` · already here: ${r.already.join(", ")}` : ""));
    } catch (er) { say((er as Error).message, true); }
  }
  async function delBatch() {
    const warn = drawCount ? ` and its ${drawCount} ${drawCount === 1 ? "draw" : "draws"}` : "";
    if (!confirm(`Delete ${name}${warn}? This can't be undone.`)) return;
    try { await call(`/api/batches/${id}`, "DELETE"); location.href = "/"; }
    catch (er) { say((er as Error).message, true); }
  }

  return (
    <div className="bp">
      <div className="wz-top"><Link href="/">← Home</Link><span /></div>

      <header className="bp-head">
        {renaming ? (
          <form onSubmit={rename} className="bp-rename">
            <input autoFocus maxLength={60} value={name} onChange={e => setName(e.target.value)} aria-label="Batch name" />
            <button className="primary" type="submit">Save</button>
            <button type="button" className="ghost" onClick={() => { setName(initialName); setRenaming(false); }}>Cancel</button>
          </form>
        ) : (
          <div>
            <h1>{name}</h1>
            <p className="bp-meta">
              {active.length} students · {drawCount} {drawCount === 1 ? "draw" : "draws"} ·{" "}
              <button type="button" className="link" onClick={() => setRenaming(true)}>Rename</button>
            </p>
          </div>
        )}
        <a className="btn primary" href={`/new?batch=${id}`}>Start a draw</a>
      </header>

      {msg && <p className={`bp-msg${msg.bad ? " bad" : ""}`} role="status">{msg.text}</p>}

      <div className="bp-tools">
        <input className="search" type="search" placeholder="Search students" aria-label="Search students" value={search} onChange={e => setSearch(e.target.value)} />
        <button type="button" onClick={() => setAddOpen(o => !o)}>{addOpen ? "Close" : "+ Add students"}</button>
      </div>

      {addOpen && (
        <form className="bp-add" onSubmit={add}>
          <label className="fl">
            <span>Names</span>
            <textarea autoFocus className="short" spellCheck={false} placeholder="Aarav Sharma, Diya Patel" value={addNames} onChange={e => setAddNames(e.target.value)} />
            <small>Commas or new lines. A removed student with the same name comes back.</small>
          </label>
          <label className="fl">
            <span>Female students among them <em>optional</em></span>
            <input placeholder="Diya Patel" value={addGirls} onChange={e => setAddGirls(e.target.value)} />
          </label>
          <div><button className="primary" type="submit" disabled={!addNames.trim()}>Add</button></div>
        </form>
      )}

      <div className="bp-table" role="table" aria-label="Students">
        <div className="bp-row bp-th" role="row">
          <span role="columnheader">#</span>
          <span role="columnheader">Name</span>
          <span role="columnheader">Gender</span>
          <span role="columnheader"><span className="sr">Actions</span></span>
        </div>
        {shown.map(s => (
          <div className="bp-row" role="row" key={s.id}>
            <span className="no">{active.indexOf(s) + 1}</span>
            {editing === s.id ? (
              <input
                autoFocus className="bp-edit" value={draft} aria-label={`New name for ${s.name}`}
                onChange={e => setDraft(e.target.value)} onBlur={() => saveName(s)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); saveName(s); } if (e.key === "Escape") setEditing(null); }}
              />
            ) : (
              <button type="button" className="bp-name" title="Click to fix the name" onClick={() => { setEditing(s.id); setDraft(s.name); }}>{s.name}</button>
            )}
            <span className="gseg" role="group" aria-label={`${s.name} gender`}>
              {(["M", "F"] as const).map(g => (
                <button type="button" key={g} aria-pressed={s.isGirl === (g === "F")}
                  onClick={() => { if (s.isGirl !== (g === "F")) update(s, { isGirl: g === "F" }, "Gender saved"); }}>{g}</button>
              ))}
            </span>
            <span><button type="button" className="link del" onClick={() => update(s, { active: false }, `${s.name} removed`)}>Remove</button></span>
          </div>
        ))}
        {!shown.length && <p className="note bp-none">{q ? `No student matches “${search}”.` : "No students yet. Add some above."}</p>}
      </div>
      <p className="note">{active.length - girls} M · {girls} F. Click a name to fix its spelling.</p>

      {removed.length > 0 && (
        <details className="bp-removed">
          <summary>Removed students ({removed.length})</summary>
          <ul>
            {removed.map(s => (
              <li key={s.id}>
                <span>{s.name}</span>
                <button type="button" className="link" onClick={() => update(s, { active: true }, `${s.name} is back`)}>Restore</button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <div className="bp-danger">
        <div>
          <b>Delete this batch</b>
          <p className="note">Removes {name}, its students{drawCount ? ` and its ${drawCount} ${drawCount === 1 ? "draw" : "draws"}` : ""}.</p>
        </div>
        <button type="button" className="danger" onClick={delBatch}>Delete batch</button>
      </div>
    </div>
  );
}
