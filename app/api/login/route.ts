import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { COOKIE, ONE_YEAR, authToken } from "@/lib/auth";

// After 5 wrong tries from one address, wait a minute before trying again.
const MAX_TRIES = 5, WINDOW_MS = 60_000;

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const now = Date.now();
  const att = await db.loginAttempt.findUnique({ where: { ip } });
  const fresh = !att || now - att.firstAt.getTime() > WINDOW_MS;
  if (!fresh && att!.count >= MAX_TRIES) {
    const wait = Math.ceil((WINDOW_MS - (now - att!.firstAt.getTime())) / 1000);
    return NextResponse.json({ error: `Too many tries. Wait ${wait} seconds.` }, { status: 429 });
  }

  const { password } = await req.json().catch(() => ({ password: "" }));
  if (typeof password !== "string" || !process.env.APP_PASSWORD || password !== process.env.APP_PASSWORD) {
    await db.loginAttempt.upsert({
      where: { ip },
      create: { ip, count: 1, firstAt: new Date(now) },
      update: fresh ? { count: 1, firstAt: new Date(now) } : { count: { increment: 1 } },
    });
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  await db.loginAttempt.deleteMany({ where: { ip } });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await authToken(), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: ONE_YEAR, path: "/",
  });
  return res;
}
