import { db } from "@/lib/db";
import CreateForm, { type BatchOption } from "./create-form";

export const dynamic = "force-dynamic";

// /new?batch=<id> comes from the home page's quick start and the batch page
export default async function NewDraw({ searchParams }: { searchParams: Promise<{ batch?: string }> }) {
  const { batch: pick } = await searchParams;
  const batches = await db.batch.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      students: { where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } },
      draws: { orderBy: { createdAt: "desc" }, take: 1, select: { name: true, teamCount: true, presentIds: true } },
      _count: { select: { draws: true } },
    },
  });
  // names and ids only: the girl/boy tag stays on the server
  const options: BatchOption[] = batches.map(b => {
    const last = b.draws[0];
    return {
      id: b.id, name: b.name, students: b.students, drawCount: b._count.draws,
      last: last ? { name: last.name, teamCount: last.teamCount, absentIds: b.students.filter(s => !last.presentIds.includes(s.id)).map(s => s.id) } : null,
    };
  });

  const initial = options.find(o => o.id === Number(pick))?.id;
  return <CreateForm batches={options} initialBatch={initial} />;
}
