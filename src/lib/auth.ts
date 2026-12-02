import "server-only";
import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";
import type { Member } from "./types";

const isProd = process.env.NODE_ENV === "production" && !process.env.DEV_MOCK_LINE;
// In production, refuse to work with default secrets.
// APP_SECRET is optional: falls back to a key derived from the server-only Supabase service key.
const SECRET =
  process.env.APP_SECRET ||
  ((process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY)
    ? createHmac("sha256", (process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY)!).update("contest-admin-cookie").digest("hex")
    : isProd
      ? ""
      : "dev-secret-change-me");
const ADMIN_COOKIE = "contest_admin";

function sign(v: string) {
  return createHmac("sha256", SECRET).update(v).digest("hex");
}

export function checkAdminPassword(pw: string) {
  const expected = process.env.ADMIN_PASSWORD || (isProd ? "" : "admin");
  if (!expected || !SECRET) return false;
  const a = Buffer.from(pw);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function setAdminCookie() {
  const exp = String(Date.now() + 1000 * 60 * 60 * 24 * 14);
  (await cookies()).set(ADMIN_COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
}

export async function clearAdminCookie() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function isAdmin() {
  const raw = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!raw) return false;
  const [exp, sig] = raw.split(".");
  if (!SECRET || !exp || !sig || sign(exp) !== sig) return false;
  return Number(exp) > Date.now();
}

/** Records/refreshes the LINE user as a member and returns their role. */
export async function touchMember(user: LineUser): Promise<Member> {
  const { one, insert, update } = await import("./db");
  const now = new Date().toISOString();
  const existing = await one<Member>("members", { line_user_id: user.userId });
  if (existing) {
    await update("members", { line_user_id: user.userId }, { name: user.name || existing.name, picture: user.picture ?? existing.picture, last_seen: now });
    return { ...existing, name: user.name || existing.name };
  }
  return insert<Member>("members", {
    line_user_id: user.userId,
    name: user.name,
    picture: user.picture ?? null,
    role: "user",
    created_at: now,
    last_seen: now,
  });
}

export interface LineUser {
  userId: string;
  name: string;
  picture?: string;
}

/**
 * Verifies a LIFF ID token with LINE and returns the user.
 * Local dev without LIFF: set DEV_MOCK_LINE=1 and send `x-mock-user`.
 */
export async function lineUser(req: Request): Promise<LineUser | null> {
  const mock = req.headers.get("x-mock-user");
  if (mock && process.env.DEV_MOCK_LINE === "1") {
    return { userId: `mock-${mock}`, name: `ผู้ทดสอบ ${mock}` };
  }
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const channelId = process.env.LINE_CHANNEL_ID;
  if (!token || !channelId) return null;
  const res = await fetch("https://api.line.me/oauth2/v2.1/verify", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ id_token: token, client_id: channelId }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const p = (await res.json()) as { sub: string; name?: string; picture?: string };
  return { userId: p.sub, name: p.name ?? "", picture: p.picture };
}
