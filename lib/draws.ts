import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { makePlan, pickLeaders, replan, type Entry } from "@/lib/engine";

export type DrawView = {
  slug: string; name: string; batch: string; teamCount: number;
  names: string[];                       // students in this draw
  absent: string[];                      // batch students left out (can be added back)
  plan: { name: string; team: number }[];
  idx: number;
  leaders: (string | null)[];            // revealed leaders per team
  leadersShown: number;
};

// 8 lowercase letters/digits: short enough to read out, hard to guess
export function newSlug(): string {
  const abc = "abcdefghijkmnpqrstuvwxyz23456789";
  return Array.from(randomBytes(8), b => abc[b % abc.length]).join("");
}

async function load(slug: string) {
  const draw = await db.draw.findUnique({ where: { slug }, include: { batch: { include: { students: true } } } });
  if (!draw) return null;
  const byId = new Map(draw.batch.students.map(s => [s.id, s]));
  return { draw, byId, plan: draw.plan as Entry[], leaderPlan: draw.leaderPlan as (number | null)[] | null };
}
type Loaded = NonNullable<Awaited<ReturnType<typeof load>>>;

// what the browser gets: names only, never the girl/boy tag
function toView({ draw, byId, plan, leaderPlan }: Loaded): DrawView {
  const present = new Set(draw.presentIds);
  const name = (id: number) => byId.get(id)?.name ?? "?";
  return {
    slug: draw.slug, name: draw.name, batch: draw.batch.name, teamCount: draw.teamCount,
    names: plan.map(e => name(e.s)),
    absent: draw.batch.students.filter(s => s.active && !present.has(s.id)).map(s => s.name).sort(),
    plan: plan.map(e => ({ name: name(e.s), team: e.t })),
    idx: draw.idx,
    leaders: Array.from({ length: draw.teamCount }, (_, t) =>
      leaderPlan && t < draw.leadersShown && leaderPlan[t] != null ? name(leaderPlan[t]!) : null),
    leadersShown: draw.leadersShown,
  };
}

export async function getDrawView(slug: string): Promise<DrawView | null> {
  const l = await load(slug);
  return l && toView(l);
}

export async function createDraw(input: { name: string; batchId: number; teamCount: number; absentIds: number[] }) {
  const students = await db.student.findMany({ where: { batchId: input.batchId, active: true } });
  const absent = new Set(input.absentIds);
  const present = students.filter(s => !absent.has(s.id));
  if (present.length < 2) throw new Error("Need at least 2 students");
  const teamCount = Math.min(Math.max(2, input.teamCount), present.length);
  const plan = makePlan(present.map(s => ({ id: s.id, girl: s.isGirl })), teamCount);
  for (let i = 0; i < 5; i++) {
    try {
      return await db.draw.create({
        data: { slug: newSlug(), name: input.name, batchId: input.batchId, teamCount, presentIds: present.map(s => s.id), plan },
      });
    } catch (e) {
      if (i === 4) throw e; // slug clash: try another
    }
  }
  throw new Error("unreachable");
}

// remove an absent student, or bring one back; picks already shown stay, the rest are re-spread
export async function changeRoster(slug: string, op: { remove?: string; add?: string }, idx: number): Promise<DrawView> {
  const l = await load(slug);
  if (!l) throw new Error("Draw not found");
  const { draw, byId, plan } = l;
  if (l.leaderPlan) throw new Error("Leaders already picked. Reset the draw to change students");
  const at = Math.min(Math.max(draw.idx, idx), plan.length);
  const isGirl = (id: number) => !!byId.get(id)?.isGirl;
  let present = draw.presentIds.slice(), waiting = plan.slice(at).map(e => e.s);
  if (op.remove) {
    const s = draw.batch.students.find(x => x.name === op.remove);
    if (!s || !waiting.includes(s.id)) throw new Error("Can't remove a student who is already in a team");
    if (present.length <= draw.teamCount) throw new Error("Need at least one student per team");
    present = present.filter(id => id !== s.id); waiting = waiting.filter(id => id !== s.id);
  } else if (op.add) {
    const s = draw.batch.students.find(x => x.name === op.add);
    if (!s || present.includes(s.id)) throw new Error("Student not found");
    present.push(s.id); waiting.push(s.id);
  }
  const next = replan(plan, at, waiting.map(id => ({ id, girl: isGirl(id) })), isGirl, draw.teamCount);
  const saved = await db.draw.update({ where: { slug }, data: { presentIds: present, plan: next, idx: at } });
  return toView({ ...l, draw: { ...draw, ...saved }, plan: next });
}

export async function resetDraw(slug: string): Promise<DrawView> {
  const l = await load(slug);
  if (!l) throw new Error("Draw not found");
  const people = l.draw.presentIds.map(id => ({ id, girl: !!l.byId.get(id)?.isGirl }));
  const plan = makePlan(people, l.draw.teamCount);
  const saved = await db.draw.update({ where: { slug }, data: { plan, idx: 0, leaderPlan: Prisma.DbNull, leadersShown: 0 } });
  return toView({ ...l, draw: { ...l.draw, ...saved, leaderPlan: null }, plan, leaderPlan: null });
}

// decided once, when leader picking starts; the browser then reveals them one team at a time
export async function startLeaders(slug: string): Promise<(string | null)[]> {
  const l = await load(slug);
  if (!l) throw new Error("Draw not found");
  if (l.draw.idx < l.plan.length) throw new Error("Finish the team draw first");
  let lp = l.leaderPlan;
  if (!lp) {
    lp = pickLeaders(l.plan, id => !!l.byId.get(id)?.isGirl, l.draw.teamCount);
    await db.draw.update({ where: { slug }, data: { leaderPlan: lp } });
  }
  return lp.map(id => (id == null ? null : l.byId.get(id)?.name ?? null));
}

export async function saveProgress(slug: string, idx: number, leadersShown: number) {
  const draw = await db.draw.findUnique({ where: { slug }, select: { plan: true, teamCount: true } });
  if (!draw) throw new Error("Draw not found");
  await db.draw.update({
    where: { slug },
    data: {
      idx: Math.min(Math.max(0, idx | 0), (draw.plan as Entry[]).length),
      leadersShown: Math.min(Math.max(0, leadersShown | 0), draw.teamCount),
    },
  });
}
