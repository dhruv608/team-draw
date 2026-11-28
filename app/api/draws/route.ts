import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createDraw } from "@/lib/draws";

const Body = z.object({
  name: z.string().trim().min(1).max(80),
  batchId: z.number().int(),
  teamCount: z.number().int().min(2).max(40),
  absentIds: z.array(z.number().int()).max(500),
});

export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Fill in the draw name and teams" }, { status: 400 });
  try {
    const draw = await createDraw(parsed.data);
    return NextResponse.json({ slug: draw.slug });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Could not create the draw" }, { status: 400 });
  }
}
