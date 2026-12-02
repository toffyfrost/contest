import { checkAdminPassword, clearAdminCookie, setAdminCookie } from "@/lib/auth";
import { fail, json } from "@/lib/contest";

export async function POST(req: Request) {
  const { password } = (await req.json()) as { password?: string };
  await new Promise((r) => setTimeout(r, 400)); // slow down guessing
  if (!password || !checkAdminPassword(password)) return fail("รหัสผ่านไม่ถูกต้อง", 401);
  await setAdminCookie();
  return json({ ok: true });
}

export async function DELETE() {
  await clearAdminCookie();
  return json({ ok: true });
}
