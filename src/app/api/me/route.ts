import { after } from "next/server";
import { fillActTranslations, readActTranslations } from "@/lib/act-translation";
import { translationItems } from "@/lib/content-translation";
import { normalizeDigits } from "@/lib/translations";
import { lineUser, touchMember } from "@/lib/auth";
import { insert, one, pulse, saveJudgeScores, select, update } from "@/lib/db";
import { fail, getCriteria, getEvent, getStage, json, publicJudge, publicTeam } from "@/lib/contest";
import type { Judge, Score, Submission, Team } from "@/lib/types";

/** Everything the signed-in LINE user needs: their team, and judge seat if any. */
export async function GET(req: Request) {
  const user = await lineUser(req);
  if (!user) return fail("กรุณาเข้าสู่ระบบผ่าน LINE", 401);

  const [member, event, criteria, stage, team, judge] = await Promise.all([
    touchMember(user),
    getEvent(),
    getCriteria(),
    getStage(),
    one<Team>("teams", { line_user_id: user.userId }),
    one<Judge>("judges", { line_user_id: user.userId }),
  ]);
  const { mc_key: _omit, ...publicEvent } = event;
  void _omit;

  let judging = null;
  if (judge) {
    const current = stage.current_team_id ? await one<Team>("teams", { id: stage.current_team_id }) : null;
    const scores = current ? await select<Score>("scores", { team_id: current.id, judge_id: judge.id }) : [];
    const submitted = current ? await one<Submission>("submissions", { team_id: current.id, judge_id: judge.id }) : null;
    const lineup = (await select<Team>("teams", { status: "approved" })).length;
    const mySubs = await select<Submission>("submissions", { judge_id: judge.id });
    judging = {
      judge: publicJudge(judge),
      current: current ? (await readActTranslations([publicTeam(current)]))[0] : null,
      values: Object.fromEntries(scores.map((s) => [s.criterion_id, Number(s.value)])),
      submitted: Boolean(submitted),
      progress: { done: mySubs.length, total: lineup },
    };
  }

  const roles = { admin: member.role === "admin", judge: Boolean(judge) };
  return json({ translationItems: await translationItems(event, criteria), user, roles, event: publicEvent, criteria, stage, team, judging });
}

export async function POST(req: Request) {
  const user = await lineUser(req);
  if (!user) return fail("กรุณาเข้าสู่ระบบผ่าน LINE", 401);
  const body = (await req.json()) as Record<string, unknown> & { action: string };

  if (body.action === "register") {
    const event = await getEvent();
    const existing = await one<Team>("teams", { line_user_id: user.userId });
    if (!existing && !event.registration_open) return fail("ปิดรับสมัครแล้ว");
    if (existing && existing.status === "approved" && !event.registration_open) return fail("ปิดรับสมัครแล้ว แก้ไขข้อมูลไม่ได้");

    const s = (k: string, max = 500) => String(body[k] ?? "").trim().slice(0, max);
    const fields = {
      name: s("name", 60),
      photo_url: body.photo_url ? s("photo_url", 500) : null,
      bio: s("bio", 300),
      act_title: s("act_title", 100),
      act_desc: s("act_desc", 500),
      member_count: Math.round(Number(body.member_count) || 0),
      members: s("members", 1000),
      lead_name: s("lead_name", 80),
      lead_phone: normalizeDigits(s("lead_phone", 20)),
      lead_line: s("lead_line", 60),
      department: s("department", 80),
    };
    if (!fields.name) return fail("กรุณาใส่ชื่อทีม");
    if (!fields.act_title) return fail("กรุณาใส่ชื่อชุดการแสดง");
    if (fields.member_count < event.min_members) return fail(`สมาชิกต้องมีอย่างน้อย ${event.min_members} คน`);
    if (!fields.lead_name || !/^[0-9+\-\s]{9,15}$/.test(fields.lead_phone)) return fail("กรุณาใส่ชื่อและเบอร์โทรหัวหน้าทีมให้ถูกต้อง");

    const dup = (await select<Team>("teams")).find(
      (t) => t.name.trim() === fields.name && t.line_user_id !== user.userId,
    );
    if (dup) return fail("ชื่อทีมนี้มีคนใช้แล้ว");

    if (existing) await update("teams", { id: existing.id }, fields);
    else
      await insert("teams", {
        ...fields,
        line_user_id: user.userId,
        status: "pending",
        perform_order: null,
        created_at: new Date().toISOString(),
      });
    if (existing?.status === "approved" && (existing.act_title !== fields.act_title || existing.act_desc !== fields.act_desc)) {
      after(() => fillActTranslations(existing.id));
    }
    await pulse();
    return json({ ok: true });
  }

  if (body.action === "bindJudge") {
    const code = String(body.code ?? "").trim().toUpperCase();
    const seat = await one<Judge>("judges", { invite_code: code });
    if (!seat) return fail("รหัสกรรมการไม่ถูกต้อง");
    if (seat.line_user_id && seat.line_user_id !== user.userId) return fail("รหัสนี้ถูกใช้โดยบัญชีอื่นแล้ว แจ้งแอดมินเพื่อรีเซ็ต");
    const other = await one<Judge>("judges", { line_user_id: user.userId });
    if (other && other.id !== seat.id) return fail(`บัญชีนี้เป็นกรรมการ "${other.name}" อยู่แล้ว`);
    await update("judges", { id: seat.id }, { line_user_id: user.userId, line_name: user.name });
    await pulse();
    return json({ ok: true });
  }

  if (body.action === "score") {
    const judge = await one<Judge>("judges", { line_user_id: user.userId });
    if (!judge) return fail("บัญชีนี้ไม่ใช่กรรมการ", 403);
    const stage = await getStage();
    const teamId = String(body.teamId ?? "");
    if (stage.phase !== "scoring" || stage.current_team_id !== teamId) return fail("ทีมนี้ปิดรับคะแนนแล้ว");
    const criteria = await getCriteria();
    const values = (body.values ?? {}) as Record<string, unknown>;
    const rows = [];
    for (const c of criteria) {
      const raw = values[c.id];
      if (raw === undefined || raw === null || raw === "") {
        if (body.submit) return fail(`ยังไม่ได้ให้คะแนน "${c.name}"`);
        continue;
      }
      const v = Number(raw);
      if (!Number.isFinite(v) || v < 0 || v > c.max_score) return fail(`คะแนน "${c.name}" ต้องอยู่ระหว่าง 0–${c.max_score}`);
      rows.push({ team_id: teamId, judge_id: judge.id, criterion_id: c.id, value: Math.round(v * 2) / 2 });
    }
    const scoreValues = Object.fromEntries(rows.map((row) => [row.criterion_id, Number(row.value)]));
    try { await saveJudgeScores(teamId, judge.id, scoreValues, Boolean(body.submit)); }
    catch (error) { return fail(error instanceof Error ? error.message : "บันทึกคะแนนไม่สำเร็จ"); }
    if (body.submit) await pulse();
    return json({ ok: true });
  }

  return fail("unknown action");
}
