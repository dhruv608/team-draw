// The login cookie holds an HMAC signed with AUTH_SECRET, so it can't be made without the secret.
// Web Crypto only, so the same code runs in middleware (edge) and in route handlers (node).
export const COOKIE = "dm_auth";
export const ONE_YEAR = 60 * 60 * 24 * 365;

export async function authToken(): Promise<string> {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  // the password is part of the signed text, so changing APP_PASSWORD logs every browser out
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode("draw-maker:v1:" + (process.env.APP_PASSWORD ?? "")));
  return Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, "0")).join("");
}

export async function isAuthed(cookie: string | undefined): Promise<boolean> {
  if (!cookie) return false;
  const want = await authToken();
  if (cookie.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= cookie.charCodeAt(i) ^ want.charCodeAt(i);
  return diff === 0;
}
