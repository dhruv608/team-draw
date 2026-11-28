/* The draw rules. Runs on the server only, because it needs the hidden girl/boy tag.
   Girls are spread first (each team gets an even share), then boys fill up so team sizes differ by at most 1.
   Who goes where and the draw order stay random. The same rule re-runs when a student is removed or added mid-draw. */

export type Person = { id: number; girl: boolean };
export type Entry = { s: number; t: number }; // student id -> team index

type Rand = () => number;

function shuffle<T>(a: T[], rnd: Rand): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// a random team among those with the lowest score that pass `ok`
function pickMin(teamCount: number, score: (t: number) => number, ok: (t: number) => boolean, rnd: Rand): number {
  let best: number[] = [], min = Infinity;
  for (let t = 0; t < teamCount; t++) {
    if (!ok(t)) continue;
    const s = score(t);
    if (s < min) { min = s; best = [t]; } else if (s === min) best.push(t);
  }
  return best[Math.floor(rnd() * best.length)];
}

// size/girls: how many students (and girls) each team already has; returns the draw order for `rest`
export function assignRest(rest: Person[], size: number[], girls: number[], teamCount: number, rnd: Rand = Math.random): Entry[] {
  size = size.slice(); girls = girls.slice();
  const start = size.slice();
  const total = rest.length + size.reduce((a, b) => a + b, 0), cap = Math.ceil(total / teamCount), out: Entry[] = [];
  for (const p of shuffle(rest.filter(p => p.girl), rnd)) {
    const t = pickMin(teamCount, t => girls[t] * 1000 + size[t], t => size[t] < cap, rnd);
    girls[t]++; size[t]++; out.push({ s: p.id, t });
  }
  for (const p of shuffle(rest.filter(p => !p.girl), rnd)) {
    const t = pickMin(teamCount, t => size[t], t => size[t] < cap, rnd);
    size[t]++; out.push({ s: p.id, t });
  }
  // draw order: always fill a team that currently shows the fewest members, so the board grows evenly
  const byTeam: Entry[][] = Array.from({ length: teamCount }, () => []);
  shuffle(out, rnd).forEach(e => byTeam[e.t].push(e));
  const order: Entry[] = [];
  while (order.length < out.length) {
    const t = pickMin(teamCount, t => start[t], t => byTeam[t].length > 0, rnd);
    order.push(byTeam[t].pop()!); start[t]++;
  }
  return order;
}

export function makePlan(people: Person[], teamCount: number, rnd: Rand = Math.random): Entry[] {
  return assignRest(people, Array(teamCount).fill(0), Array(teamCount).fill(0), teamCount, rnd);
}

// keeps the first `idx` picks (already shown) and re-spreads everyone in `waiting`
export function replan(plan: Entry[], idx: number, waiting: Person[], isGirl: (id: number) => boolean, teamCount: number, rnd: Rand = Math.random): Entry[] {
  const done = plan.slice(0, idx), size = Array(teamCount).fill(0), girls = Array(teamCount).fill(0);
  for (const e of done) { size[e.t]++; if (isGirl(e.s)) girls[e.t]++; }
  return done.concat(assignRest(waiting, size, girls, teamCount, rnd));
}

/* Leaders: girls lead about their share of the class (at least 1 when there are girls),
   in random teams that have a girl; every other team gets a boy leader when it has one. */
export function pickLeaders(plan: Entry[], isGirl: (id: number) => boolean, teamCount: number, rnd: Rand = Math.random): (number | null)[] {
  const members: number[][] = Array.from({ length: teamCount }, () => []);
  for (const e of plan) members[e.t].push(e.s);
  const total = plan.length, girls = plan.filter(e => isGirl(e.s)).length;
  const want = girls ? Math.max(1, Math.round(teamCount * girls / total)) : 0;
  const girlLed = new Set(shuffle(members.map((_, t) => t).filter(t => members[t].some(isGirl)), rnd).slice(0, want));
  return members.map((m, t) => {
    if (!m.length) return null;
    const pool = m.filter(id => girlLed.has(t) === isGirl(id));
    const from = pool.length ? pool : m;
    return from[Math.floor(rnd() * from.length)];
  });
}
