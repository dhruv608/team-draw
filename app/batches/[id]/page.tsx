import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import BatchEditor from "./batch-editor";

export const dynamic = "force-dynamic";

// Teacher-only page (behind the password). It is the one place gender is shown, so it can be corrected; draws never show it.
export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const batch = await db.batch.findUnique({
    where: { id },
    include: {
      students: { orderBy: { name: "asc" }, select: { id: true, name: true, isGirl: true, active: true } },
      _count: { select: { draws: true } },
    },
  });
  if (!batch) notFound();
  return <BatchEditor id={batch.id} name={batch.name} drawCount={batch._count.draws} initial={batch.students} />;
}
