/* One-time import of the class lists used by the old single-file version.
   Run: npm run import -- <folder with students.txt and girls.txt> "<Batch name>"
   e.g. npm run import -- ../team-draw "P25 Batch"
        npm run import -- ../team-draw/batches/p26 "P26 Batch"
   Running it again for the same batch adds only students that are new. */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { parseNames } from "../lib/names";

const [dir, batchName] = process.argv.slice(2);
if (!dir || !batchName) {
  console.error('Usage: npm run import -- <folder> "<Batch name>"');
  process.exit(1);
}
const read = (f: string) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), "utf8") : "");

async function main() {
  const db = new PrismaClient();
  const names = parseNames(read("students.txt"));
  const girls = new Set(parseNames(read("girls.txt")).map(n => n.toLowerCase()));
  if (!names.length) throw new Error(`No names in ${join(dir, "students.txt")}`);
  const missing = [...girls].filter(g => !names.some(n => n.toLowerCase() === g));
  if (missing.length) console.warn("In girls.txt but not in students.txt:", missing.join(", "));

  const batch = await db.batch.upsert({ where: { name: batchName }, create: { name: batchName }, update: {} });
  const res = await db.student.createMany({
    data: names.map(name => ({ batchId: batch.id, name, isGirl: girls.has(name.toLowerCase()) })),
    skipDuplicates: true,
  });
  console.log(`${batchName}: ${names.length} students in the list, ${res.count} added, ${[...girls].length} girls tagged`);
  await db.$disconnect();
}

main().catch(e => { console.error(e); process.exit(1); });
