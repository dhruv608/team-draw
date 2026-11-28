import Link from "next/link";
import { db } from "@/lib/db";
import type { Entry } from "@/lib/engine";
import { teamColor } from "@/lib/colors";
import DeleteDraw from "./delete-draw";

export const dynamic = "force-dynamic";

type DrawRow = { plan: unknown; idx: number; leadersShown: number; teamCount: number };

function progress(d: DrawRow) {
  const total = (d.plan as Entry[]).length;
  if (d.idx >= total && d.leadersShown >= d.teamCount) return { state: "done", label: "Done", pct: 100, action: "Open" };
  if (d.idx >= total) return { state: "live", label: "Leaders left", pct: 100, action: "Continue" };
  if (d.idx > 0) return { state: "live", label: `${d.idx} of ${total} drawn`, pct: (d.idx / total) * 100, action: "Continue" };
  return { state: "new", label: "Not started", pct: 0, action: "Start" };
}

const date = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default async function Home() {
  const [batches, draws] = await Promise.all([
    db.batch.findMany({ orderBy: { createdAt: "asc" }, include: { _count: { select: { students: { where: { active: true } }, draws: true } } } }),
    db.draw.findMany({ orderBy: { createdAt: "desc" }, include: { batch: { select: { id: true, name: true } } } }),
  ]);
  // each batch keeps one colour everywhere on this page
  const colorOf = new Map(batches.map((b, i) => [b.id, teamColor(i)]));
  // a draw that is half done comes first, so it's easy to pick up again
  const sorted = [...draws].sort((a, b) => Number(progress(b).state === "live") - Number(progress(a).state === "live"));

  return (
    <div className="home">
      <header className="home-top">
        <h1 className="home-title">Team Draw</h1>
        <Link className="btn primary" href="/new">+ Create draw</Link>
      </header>

      <section className="recent">
        <h2>Draws</h2>
        {!sorted.length && <p className="recent-empty">No draws yet. Press <b>Create draw</b> to start the first one.</p>}
        <div className="cards">
          {sorted.map(d => {
            const p = progress(d);
            return (
              <article className={`dc ${p.state}`} key={d.id} style={{ ["--c" as string]: colorOf.get(d.batch.id) }}>
                <div className="dc-top">
                  <span className="dc-batch">{d.batch.name}</span>
                  <span className="dc-date">{date(d.createdAt)}</span>
                </div>
                <a className="dc-name" href={`/d/${d.slug}`}>{d.name}</a>
                <div className="dc-meta">{(d.plan as Entry[]).length} students · {d.teamCount} teams</div>
                <div className="dc-prog" aria-label={p.label}><i style={{ width: `${p.pct}%` }} /></div>
                <div className="dc-state">{p.state === "done" ? "✓ Done" : p.label}</div>
                <div className="dc-acts">
                  <a className="btn primary" href={`/d/${d.slug}`}>{p.action}</a>
                  <a className="dc-link" href={`/r/${d.slug}`} target="_blank" rel="noreferrer">Result</a>
                  <DeleteDraw slug={d.slug} name={d.name} />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section>
        <h2>Batches</h2>
        <div className="start-batches">
          {batches.map(b => (
            <a key={b.id} className="sb" href={`/batches/${b.id}`} style={{ ["--c" as string]: colorOf.get(b.id) }}>
              <b>{b.name}</b>
              <span>{b._count.students} students · {b._count.draws} {b._count.draws === 1 ? "draw" : "draws"}</span>
            </a>
          ))}
          <Link href="/batches/new" className="sb sb-new">
            <b>+ New batch</b>
            <span>Upload or type a class list</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
