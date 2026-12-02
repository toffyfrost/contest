import { isAdmin, lineUser } from "@/lib/auth";
import { uploadImage } from "@/lib/db";
import { fail, json } from "@/lib/contest";

const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export async function POST(req: Request) {
  const admin = await isAdmin();
  const user = admin ? null : await lineUser(req);
  if (!admin && !user) return fail("unauthorized", 401);

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail("ไม่พบไฟล์");
  if (!ALLOWED.includes(file.type)) return fail("รองรับเฉพาะไฟล์ JPG, PNG, WEBP");
  if (file.size > 4 * 1024 * 1024) return fail("ไฟล์ใหญ่เกิน 4MB");

  const folder = admin ? String(form.get("folder") || "admin").replace(/[^a-z]/g, "") || "admin" : "teams";
  return json({ url: await uploadImage(file, folder) });
}
