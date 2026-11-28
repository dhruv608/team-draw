import { notFound } from "next/navigation";
import { getDrawView } from "@/lib/draws";
import { teamColor } from "@/lib/colors";

export const dynamic = "force-dynamic";

// read-only result for students: only what has been revealed in class so far
export default async function Result({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const v = await getDrawView(slug);
  if (!v) notFound();
  const teams = Array.from({ length: v.teamCount }, () => [] as string[]);
  v.plan.slice(0, v.idx).forEach(p => teams[p.team].push(p.name));
  const done = v.idx >= v.plan.length;

  return (
    <div className="final-in result" style={{ paddingBlock: 8 }}>
      <div className="final-head">
        <div>
          <div className="eyebrow">{v.batch}</div>
          <h2>{v.name}</h2>
          <div className="result-meta">
            {done ? `${v.plan.length} students · ${v.teamCount} teams` : `Draw in progress: ${v.idx} of ${v.plan.length} drawn. Refresh to see more.`}
          </div>
        </div>
      </div>
      {v.idx === 0 ? <div className="empty">The draw hasn&apos;t started yet.</div> : (
        <div className="final-grid" style={{ ["--cols" as string]: Math.min(5, v.teamCount) }}>
          {teams.map((m, i) => (
            <div className="fcard" key={i} style={{ ["--c" as string]: teamColor(i), ["--i" as string]: i }}>
              <div className="fh">Team {i + 1}</div>
              {v.leaders[i] && (
                <div className="flead">
                  <svg viewBox="0 0 48 30" aria-hidden="true"><path d="M3 27 7 7l10 9 7-14 7 14 10-9 4 20z" fill="currentColor" /></svg>
                  <div><small>Leader</small><b>{v.leaders[i]}</b></div>
                </div>
              )}
              <ul>{m.filter(n => n !== v.leaders[i]).map(n => <li key={n}>{n}</li>)}</ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
