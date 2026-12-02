import { checkAdminPassword, clearAdminCookie, lineUser, setAdminCookie, touchMember } from "@/lib/auth";
import { update } from "@/lib/db";
import { fail, json } from "@/lib/contest";

/**
 * Password login. When opened inside LINE (token present), the LINE account
 * is promoted to admin too, so next time it signs in with LINE alone.
 */
export async function POST(req: Request) {
  const { password } = (await req.json()) as { password?: string };
  await new Promise((r) => setTimeout(r, 400)); // slow down guessing
  if (!password || !checkAdminPassword(password)) return fail("รหัสผ่านไม่ถูกต้อง", 401);
  const user = await lineUser(req);
  if (user) {
    await touchMember(user);
    await update("members", { line_user_id: user.userId }, { role: "admin" });
  }
  await setAdminCookie();
  return json({ ok: true, promoted: Boolean(user) });
}

export async function DELETE() {
  await clearAdminCookie();
  return json({ ok: true });
}
