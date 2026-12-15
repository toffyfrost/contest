import { isAdmin } from "@/lib/auth";
import { costumeDb, required, unavailable } from "@/lib/costume-db";
import { fail, json } from "@/lib/contest";

export async function GET() {
  if (!(await isAdmin())) return fail("unauthorized",401);
  try {
    const db = costumeDb();
    const [state,contestants,criteria,seats,assigned,votes,finalists,sheets,audit] = await Promise.all([
      db.from("costume_contest").select("*").eq("id",1).single().then(required),
      db.from("costume_contestants").select("*").order("bib").then(required),
      db.from("costume_criteria").select("*").order("sort").then(required),
      db.from("judges").select("id,name,line_user_id").order("sort").then(required),
      db.from("costume_judges").select("judge_id").then(required),
      db.rpc("costume_vote_counts").then(required),
      db.from("costume_finalists").select("contestant_id").then(required),
      db.from("costume_submissions").select("judge_id").then(required),
      db.from("costume_audit").select("id,action,payload,created_at").order("id",{ascending:false}).limit(25).then(required),
    ]);
    const judge_ids = assigned.map(j=>j.judge_id);
    const judges = seats.map(j=>({id:j.id,name:j.name,bound:!!j.line_user_id,selected:judge_ids.includes(j.id)}));
    return json({contest:{...state,judge_ids},contestants,criteria,judges,votes,finalists,sheets,audit});
  } catch { return unavailable(); }
}

export async function POST(req: Request) {
  if (!(await isAdmin())) return fail("unauthorized",401);
  if (req.headers.get("origin") !== new URL(req.url).origin) return fail("คำขอไม่ถูกต้อง",403);
  try {
    const cmd = await req.json().catch(()=>null);
    if (!cmd || typeof cmd.action!=="string") return fail("คำขอไม่ถูกต้อง",400);
    const {error} = await costumeDb().rpc("manage_costume",{cmd});
    if (error?.code==="23505") return fail("หมายเลขผู้ประกวดซ้ำ",409);
    if (error?.code==="P0001") return fail(error.message,409);
    if (error) return fail("กรุณาตรวจสอบข้อมูลอีกครั้ง",400);
    return json({ok:true});
  } catch { return unavailable(); }
}
