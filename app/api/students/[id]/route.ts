import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { tidy } from "@/lib/names";

const Body = z.object({
  name: z.string().max(80).optional(),
  isGirl: z.boolean().optional(),
  // removed students stay in the database so past draws still show their names
  active: z.boolean().optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const b = Body.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const s = await db.student.findUnique({ where: { id } });
  if (!s) return NextResponse.json({ error: "Student not found" }, { status: 404 });
  const data: { name?: string; isGirl?: boolean; active?: boolean } = { isGirl: b.data.isGirl, active: b.data.active };
  if (b.data.name !== undefined) {
    const name = tidy(b.data.name);
    if (!name) return NextResponse.json({ error: "Name can't be empty" }, { status: 400 });
    const clash = await db.student.findFirst({ where: { batchId: s.batchId, name: { equals: name, mode: "insensitive" }, NOT: { id } } });
    if (clash) return NextResponse.json({ error: `${name} is already in this batch` }, { status: 400 });
    data.name = name;
  }
  const saved = await db.student.update({ where: { id }, data, select: { id: true, name: true, isGirl: true, active: true } });
  return NextResponse.json(saved);
}
