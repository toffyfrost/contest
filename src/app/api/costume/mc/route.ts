import { timingSafeEqual } from "node:crypto";
import { costumeDb, required, unavailable } from "@/lib/costume-db";
import { fail, getEvent, json } from "@/lib/contest";

export async function GET(req: Request) {
  try {
    const {mc_key} = await getEvent();
    const key = Buffer.from(new URL(req.url).searchParams.get("k") ?? "");
    const expected = Buffer.from(mc_key ?? "");
    if (key.length === 0 || key.length !== expected.length || !timingSafeEqual(key, expected))
      return fail("ลิงก์พิธีกรไม่ถูกต้อง",403);
    const db = costumeDb();
    const [state, finalists, judges, submissions] = await Promise.all([
      db.from("costume_contest").select("phase,current_finalist_id,last_finalist_id,decision").eq("id",1).single().then(required),
      db.from("costume_finalists").select("contestant_id").then(required),
      db.from("costume_judges").select("judge_id").then(required),
      db.from("costume_submissions").select("judge_id").then(required),
    ]);
    const lineup = finalists.length ? required(await db.from("costume_contestants")
      .select("id,bib,real_name,nickname,department,photo_url")
      .in("id",finalists.map(row=>row.contestant_id)).order("bib")) : [];
    return json({phase:state.phase, lineup, active:state.phase === "final" ? state.current_finalist_id : null,
      last:state.last_finalist_id, winner:state.phase === "finalized" ? state.decision?.winner_id : null,
      submitted:submissions.length, judgeCount:judges.length});
  } catch { return unavailable(); }
}
