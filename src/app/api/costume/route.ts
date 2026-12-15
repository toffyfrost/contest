import { randomBytes, createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { costumeDb, required, unavailable, uuidPattern } from "@/lib/costume-db";
import { fail, json } from "@/lib/contest";

const cookieName = process.env.NODE_ENV === "production" ? "__Host-costume-voter" : "costume-voter";

function sign(id: string) {
  const key = process.env.APP_SECRET ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!key) throw Error("Missing voter signing key");
  return createHmac("sha256", key).update("costume-voter:").update(id).digest("hex");
}
function identify(value?: string) {
  if (!value || !/^[0-9a-f]{64}\.[0-9a-f]{64}$/.test(value)) return null;
  const [id, signature] = value.split(".");
  return timingSafeEqual(Buffer.from(signature), Buffer.from(sign(id))) ? id : null;
}
const digest = (id: string) => createHash("sha256").update(id).digest("hex");

export async function GET() {
  try {
    const db = costumeDb();
    const jar = await cookies();
    const id = identify(jar.get(cookieName)?.value);
    const state = required(await db.from("costume_contest").select("phase,decision").eq("id", 1).single());
    const [contestants, votedFor] = await Promise.all([
      state.phase === "setup" ? [] : db.from("costume_contestants").select("id,bib,real_name,nickname,department,photo_url").order("bib").then(required),
      id ? db.from("costume_votes").select("contestant_id").eq("voter_hash", digest(id)).limit(1)
        .then(r => required(r)[0]?.contestant_id ?? null) : null,
    ]);
    if (!id && state.phase === "voting") {
      const fresh = randomBytes(32).toString("hex");
      jar.set(cookieName, fresh + "." + sign(fresh), {
        httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30,
      });
    }
    return json({ phase: state.phase, contestants, votedFor,
      winner: state.phase === "finalized" ? state.decision?.winner_id : null });
  } catch { return unavailable(); }
}

export async function POST(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin) return fail("คำขอไม่ถูกต้อง", 403);
  try {
    const id = identify((await cookies()).get(cookieName)?.value);
    const body = await req.json().catch(() => null);
    if (!id || !uuidPattern.test(String(body?.contestantId ?? ""))) return fail("กรุณาเปิดหน้าโหวตใหม่", 400);
    const {error} = await costumeDb().rpc("cast_costume_vote", {p_voter_hash:digest(id),p_contestant:body.contestantId});
    if (error?.code === "23505") return fail("เบราว์เซอร์นี้โหวตแล้ว", 409);
    if (error?.code === "P0001") return fail(error.message, 409);
    if (error) return unavailable();
    return json({ok:true});
  } catch { return unavailable(); }
}
