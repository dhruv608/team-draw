import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { parseNames } from "@/lib/names";

const Add = z.object({ names: z.string(), girls: z.string().default("") });

// adds students to a saved batch; a name that was removed earlier comes back instead of being added twice
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const batchId = Number((await params).id);
  const b = Add.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "Type at least one name" }, { status: 400 });
  const names = parseNames(b.data.names);
  if (!names.length) return NextResponse.json({ error: "Type at least one name" }, { status: 400 });
  const girls = new Set(parseNames(b.data.girls).map(n => n.toLowerCase()));
  const existing = await db.student.findMany({ where: { batchId } });
  const byName = new Map(existing.map(s => [s.name.toLowerCase(), s]));
  const already: string[] = [];
  for (const name of names) {
    const old = byName.get(name.toLowerCase());
    if (old?.active) { already.push(name); continue; }
    if (old) await db.student.update({ where: { id: old.id }, data: { active: true } });
    else await db.student.create({ data: { batchId, name, isGirl: girls.has(name.toLowerCase()) } });
  }
  const students = await db.student.findMany({ where: { batchId }, orderBy: { name: "asc" }, select: { id: true, name: true, isGirl: true, active: true } });
  return NextResponse.json({ students, already });
}
