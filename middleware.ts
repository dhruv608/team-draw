import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, isAuthed } from "@/lib/auth";

// Everything needs the password except the login itself and the read-only result pages sent to students.
const OPEN = [/^\/login$/, /^\/api\/login$/, /^\/r\/[^/]+$/];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (OPEN.some(r => r.test(pathname))) return NextResponse.next();
  if (await isAuthed(req.cookies.get(COOKIE)?.value)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/|sounds/|icon.svg).*)"] };
