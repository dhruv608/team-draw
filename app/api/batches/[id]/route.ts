import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const Rename = z.object({ name: z.string().trim().min(1).max(60) });
type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const id = Number((await params).id);
  const b = Rename.safeParse(await req.json().catch(() => null));
  if (!b.success) return NextResponse.json({ error: "Give the batch a name" }, { status: 400 });
  const clash = await db.batch.findFirst({ where: { name: { equals: b.data.name, mode: "insensitive" }, NOT: { id } } });
  if (clash) return NextResponse.json({ error: "Another batch already has this name" }, { status: 400 });
  await db.batch.update({ where: { id }, data: { name: b.data.name } });
  return NextResponse.json({ ok: true });
}

// deletes the batch with its students and every draw made from it
export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const id = Number((await params).id);
  await db.batch.deleteMany({ where: { id } });
  return NextResponse.json({ ok: true });
}
