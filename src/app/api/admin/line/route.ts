import { lineUser, setAdminCookie, touchMember } from "@/lib/auth";
import { fail, json } from "@/lib/contest";

/** Sign in to the admin backend with LINE, for members whose role is admin. */
export async function POST(req: Request) {
  const user = await lineUser(req);
  if (!user) return fail("กรุณาเข้าสู่ระบบผ่าน LINE", 401);
  const m = await touchMember(user);
  if (m.role !== "admin") return fail("บัญชี LINE นี้ยังไม่ได้รับสิทธิ์แอดมิน", 403);
  await setAdminCookie();
  return json({ ok: true });
}
