import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

const Body = z.object({
  name: z.string().trim().min(1).max(60),
  // already cleaned by the Create Draw form (lib/names); `girl` only feeds the hidden balancing
  students: z.array(z.object({ name: z.string().trim().min(1).max(80), girl: z.boolean() })).min(2).max(500),
});

export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Give the batch a name and add at least 2 students" }, { status: 400 });
  const { name, students } = parsed.data;
  if (new Set(students.map(s => s.name.toLowerCase())).size !== students.length)
    return NextResponse.json({ error: "Two students have the same name" }, { status: 400 });
  if (await db.batch.findUnique({ where: { name } }))
    return NextResponse.json({ error: "A batch with this name already exists" }, { status: 400 });
  const batch = await db.batch.create({
    data: { name, students: { create: students.map(s => ({ name: s.name, isGirl: s.girl })) } },
    include: { students: { select: { id: true, name: true } } },
  });
  return NextResponse.json({ id: batch.id, students: batch.students });
}
