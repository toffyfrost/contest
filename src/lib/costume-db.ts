import "server-only";
import { createClient } from "@supabase/supabase-js";
import { fail } from "@/lib/contest";

export function costumeDb() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Costume contest requires a configured Supabase project.");
  return createClient(url, key, { auth: { persistSession: false } });
}

export function required<T>(result: {data: T; error: {message: string} | null}): NonNullable<T> {
  if (result.error || result.data == null) throw Error(result.error?.message ?? "Missing contest data");
  return result.data;
}

export const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function unavailable() { return fail("โหลดกิจกรรมไม่สำเร็จ", 503); }
