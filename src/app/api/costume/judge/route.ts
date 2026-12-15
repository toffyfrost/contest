import { lineUser } from "@/lib/auth";
import { costumeDb, required, unavailable } from "@/lib/costume-db";
import { fail, json } from "@/lib/contest";

async function seat(req: Request) {
  const user = await lineUser(req);
  if (!user) return {error:fail("กรุณาเข้าสู่ระบบผ่าน LINE",401)} as const;
  const db = costumeDb();
  const assigned = required(await db.from("costume_judges").select("judge_id").eq("line_user_id",user.userId).limit(1));
  if (!assigned.length) return {error:fail("ไม่มีสิทธิ์กรรมการกิจกรรมนี้",403)} as const;
  return {id:assigned[0].judge_id,db} as const;
}

export async function GET(req: Request) {
  try {
    const auth = await seat(req);
    if (auth.error) return auth.error;
    const {db,id} = auth;
    const {phase} = required(await db.from("costume_contest").select("phase").eq("id",1).single());
    if (phase!=="final" && phase!=="finalized") return json({phase,contestants:[],criteria:[],sheet:[],submitted:false});
    const [finalists,criteria,sheet,submissions] = await Promise.all([
      db.from("costume_finalists").select("contestant_id").then(required),
      db.from("costume_criteria").select("*").order("sort").then(required),
      db.from("costume_sheets").select("contestant_id,criterion_id,value").eq("judge_id",id).then(required),
      db.from("costume_submissions").select("judge_id").eq("judge_id",id).then(required),
    ]);
    const contestants = finalists.length ? required(await db.from("costume_contestants")
      .select("id,bib,real_name,nickname,department,photo_url").in("id",finalists.map(x=>x.contestant_id)).order("bib")) : [];
    return json({phase,contestants,criteria,sheet,submitted:submissions.length>0});
  } catch { return unavailable(); }
}

export async function POST(req: Request) {
  try {
    const auth = await seat(req);
    if (auth.error) return auth.error;
    const body = await req.json().catch(()=>null);
    if (body?.submit!==true || typeof body.values!=="object" || !body.values)
      return fail("กรุณาตรวจสอบคะแนน",400);
    const {error} = await auth.db.rpc("save_costume_sheet",{p_judge:auth.id,p_values:body.values});
    if (error?.code==="P0001") return fail(error.message,409);
    if (error) return unavailable();
    return json({ok:true});
  } catch { return unavailable(); }
}
