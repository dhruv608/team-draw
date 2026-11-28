import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { changeRoster, resetDraw, saveProgress, startLeaders } from "@/lib/draws";

const Progress = z.object({ idx: z.number().int(), leadersShown: z.number().int() });
const Roster = z.object({ idx: z.number().int(), remove: z.string().optional(), add: z.string().optional() })
  .refine(b => !!b.remove !== !!b.add, "Give remove or add");

// the draw page's calls: save progress, change who is in, reset, start leader picking
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string; action: string }> }) {
  const { slug, action } = await params;
  const body = await req.json().catch(() => ({}));
  try {
    switch (action) {
      case "progress": {
        const b = Progress.parse(body);
        await saveProgress(slug, b.idx, b.leadersShown);
        return NextResponse.json({ ok: true });
      }
      case "roster": {
        const b = Roster.parse(body);
        return NextResponse.json(await changeRoster(slug, { remove: b.remove, add: b.add }, b.idx));
      }
      case "reset":
        return NextResponse.json(await resetDraw(slug));
      case "leaders":
        return NextResponse.json({ leaders: await startLeaders(slug) });
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 404 });
    }
  } catch (e) {
    const msg = e instanceof z.ZodError ? "Bad request" : e instanceof Error ? e.message : "Something went wrong";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
