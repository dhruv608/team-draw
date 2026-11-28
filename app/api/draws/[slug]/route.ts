import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function DELETE(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await db.draw.deleteMany({ where: { slug } });
  return NextResponse.json({ ok: true });
}
