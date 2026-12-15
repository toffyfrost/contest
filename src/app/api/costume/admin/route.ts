import { isAdmin } from "@/lib/auth";
import { costumeDb, required, unavailable, uuidPattern } from "@/lib/costume-db";
import { fail, getEvent, json } from "@/lib/contest";

export async function GET() {
  if (!(await isAdmin())) return fail("unauthorized",401);
  try {
    const db = costumeDb();
    const [state,contestants,criteria,seats,assigned,votes,finalists,sheets,audit,event] = await Promise.all([
      db.from("costume_contest").select("*").eq("id",1).single().then(required),
      db.from("costume_contestants").select("*").order("bib").then(required),
      db.from("costume_criteria").select("*").order("sort").then(required),
      db.from("judges").select("id,name,line_user_id").order("sort").then(required),
      db.from("costume_judges").select("judge_id").then(required),
      db.rpc("costume_vote_counts").then(required),
      db.from("costume_finalists").select("contestant_id").then(required),
      db.from("costume_submissions").select("judge_id").then(required),
      db.from("costume_audit").select("id,action,payload,created_at").order("id",{ascending:false}).limit(25).then(required),
      getEvent(),
    ]);
    const judge_ids = assigned.map(j=>j.judge_id);
    const judges = seats.map(j=>({id:j.id,name:j.name,bound:!!j.line_user_id,selected:judge_ids.includes(j.id)}));
    return json({mcUrl: "/mc/costume?k=" + encodeURIComponent(event.mc_key),contest:{...state,judge_ids},contestants,criteria,judges,votes,finalists,sheets,audit});
  } catch { return unavailable(); }
}

export async function POST(req: Request) {
  if (!(await isAdmin())) return fail("unauthorized",401);
  if (req.headers.get("origin") !== new URL(req.url).origin) return fail("คำขอไม่ถูกต้อง",403);
  try {
    const cmd = await req.json().catch(()=>null);
    if (!cmd || typeof cmd.action!=="string") return fail("คำขอไม่ถูกต้อง",400);
    if (cmd.action === "stageFinalist" && cmd.id !== null && (typeof cmd.id !== "string" || !uuidPattern.test(cmd.id))) return fail("ไม่พบผู้เข้าประกวด",400);
    const db = costumeDb();
    if (cmd.action === "judges") {
      if (!Array.isArray(cmd.judge_ids) || cmd.judge_ids.length === 0 || cmd.judge_ids.some((id: unknown) => typeof id !== "string" || !uuidPattern.test(id))) {
        return fail("เลือกกรรมการที่ผูก LINE อย่างน้อย 1 คนก่อนบันทึก",400);
      }
      const judgeIds = [...new Set<string>(cmd.judge_ids)];
      const {data: linkedJudges,error: judgeLookupError} = await db.from("judges").select("id,line_user_id").in("id",judgeIds);
      if (judgeLookupError) {
        console.error("[costume-admin] judge lookup failed", {code:judgeLookupError.code,message:judgeLookupError.message});
        return fail("ตรวจสอบกรรมการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",503);
      }
      if (linkedJudges.length !== judgeIds.length) return fail("พบกรรมการบางรายไม่มีอยู่ในระบบ กรุณาโหลดหน้าใหม่",409);
      if (linkedJudges.some(judge => !judge.line_user_id)) return fail("เลือกได้เฉพาะกรรมการที่ผูก LINE แล้ว กรุณาตรวจสอบสถานะ LINE",409);
      cmd.judge_ids = judgeIds;
    }
    const {error} = cmd.action === "stageFinalist"
      ? await db.rpc("stage_costume_finalist", {p_id: cmd.id})
      : await db.rpc("manage_costume",{cmd});
    if (error) console.error("[costume-admin] RPC failed", {action:cmd.action,code:error.code,message:error.message});
    if (error?.code==="23505" && cmd.action === "judges") return fail("บัญชี LINE นี้ถูกผูกกับกรรมการคนอื่นแล้ว กรุณาตรวจสอบบัญชีที่เลือก",409);
    if (error?.code==="23505") return fail("หมายเลขผู้ประกวดซ้ำ",409);
    if (error?.code==="P0001") return fail(error.message,409);
    if (error?.code==="23503") return fail("บันทึกไม่ได้ เพราะข้อมูลนี้ยังถูกใบคะแนนหรือรายการอื่นอ้างอิงอยู่",409);
    if (error?.code==="22P02" || error?.code==="23514" || error?.code==="22003") return fail("ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบหมายเลขและคะแนนเต็มอีกครั้ง",400);
    if (error?.code==="42501") return fail("ระบบไม่มีสิทธิ์บันทึกข้อมูล โปรดแจ้งผู้ดูแลระบบ",503);
    if (error?.code==="PGRST202" || error?.code==="42883") return fail("ระบบบันทึกกรรมการยังไม่พร้อม กรุณาแจ้งผู้ดูแลระบบ",503);
    if (error) return fail(`บันทึกไม่สำเร็จ (รหัส ${error.code ?? "ไม่ทราบ"}) กรุณาลองใหม่หรือติดต่อผู้ดูแลระบบ`,500);
    return json({ok:true});
  } catch { return unavailable(); }
}
