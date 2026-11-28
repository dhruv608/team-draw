"use client";
import { useState } from "react";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const res = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (res.ok) {
      const next = new URLSearchParams(location.search).get("next");
      location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
      return;
    }
    setErr((await res.json().catch(() => ({}))).error ?? "Wrong password");
    setPw(""); setBusy(false);
  }

  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <div>
          <div className="eyebrow">Team Draw</div>
          <h1>Enter password</h1>
        </div>
        <div className="field">
          <label htmlFor="pw" className="lbl-sm">Password</label>
          <input id="pw" type="password" inputMode="numeric" autoComplete="current-password" autoFocus
            value={pw} onChange={e => setPw(e.target.value)} />
        </div>
        {err && <div className="err" role="alert">{err}</div>}
        <button className="primary" type="submit" disabled={busy || !pw}>{busy ? "Checking…" : "Open"}</button>
      </form>
    </main>
  );
}
