import { fillActTranslations, readActTranslations } from "@/lib/act-translation";
import { after } from "next/server";
import { translationItems, editTranslation, fillTranslations } from "@/lib/content-translation";
import { randomUUID } from "crypto";
import { isAdmin } from "@/lib/auth";
import { changeResults, insert, pulse, remove, select, update, upsert, usingSupabase } from "@/lib/db";
import { board, byOrder, fail, getCriteria, getEvent, getJudges, getStage, json } from "@/lib/contest";
import type { Criterion, EventInfo, Judge, Member, Submission, Team } from "@/lib/types";

export const maxDuration = 30;

const code = () => Math.random().toString(36).slice(2, 8).toUpperCase();

export async function GET() {
  if (!(await isAdmin())) return fail("unauthorized", 401);
  const [members, event, criteria, judges, teams, stage, b, subs] = await Promise.all([
    select<Member>("members"),
    getEvent(),
    getCriteria(),
    getJudges(),
    select<Team>("teams"),
    getStage(),
    board(),
    select<Submission>("submissions"),
  ]);
  return json({ translationItems: await translationItems(event, criteria), event, criteria, judges, teams: await readActTranslations(teams.sort(byOrder)), stage, history: b.history, rows: b.rows, submissions: subs, usingSupabase, members: members.sort((a, b) => b.last_seen.localeCompare(a.last_seen)) });
}

const EVENT_FIELDS: (keyof EventInfo)[] = [
  "name", "tagline", "description", "rules", "venue", "event_date", "register_deadline", "poster_url", "poster_url_en", "poster_url_my",
  "prizes", "contact", "min_members", "registration_open", "act_minutes_min", "act_minutes_max",
];
const TEAM_FIELDS: (keyof Team)[] = [
  "name", "photo_url", "bio", "act_title", "act_desc", "member_count", "members", "lead_name", "lead_phone",
  "lead_line", "department", "status", "perform_order",
];
const pick = <T extends object>(src: Record<string, unknown>, keys: (keyof T)[]) =>
  Object.fromEntries(Object.entries(src).filter(([k]) => (keys as string[]).includes(k)));

export async function POST(req: Request) {
  if (!(await isAdmin())) return fail("unauthorized", 401);
  const body = (await req.json()) as Record<string, unknown> & { action: string };
  const id = body.id as string | undefined;

  if (body.action === "retryActTranslations") {
    if (!id || !(await select<Team>("teams", { id, status: "approved" })).length) return fail("ไม่พบทีม");
    after(() => fillActTranslations(id));
    return json({ ok: true });
  }
  if (body.action === "editTranslation") {
    if (!(await editTranslation(body))) return fail("กรุณาตรวจสอบคำแปลและต้นฉบับอีกครั้ง");
    await pulse();
    return json({ ok: true });
  }
  if (body.action === "retryTranslations") {
    after(fillTranslations);
    return json({ ok: true });
  }
  if (["certifyResults", "revealResults", "reopenSubmission", "resetEvent", "wipeAll"].includes(body.action)) {
    if (body.action === "wipeAll" && body.confirm !== "ล้างข้อมูล") return fail("พิมพ์คำยืนยันไม่ถูกต้อง");
    if (body.action === "revealResults" && ![1,2,3,4].includes(body.step as number)) return fail("ขั้นประกาศไม่ถูกต้อง");
    if (body.action === "reopenSubmission" && (typeof body.reason !== "string" || !body.reason.trim() ||
      typeof body.teamId !== "string" || !body.teamId || typeof body.judgeId !== "string" || !body.judgeId)) return fail("กรุณาระบุทีม กรรมการ และเหตุผล");
    try {
      await changeResults({ action: body.action, ...(body.action === "revealResults" ? { step: body.step as number } : {}),
        ...(body.action === "reopenSubmission" ? { teamId: body.teamId as string, judgeId: body.judgeId as string, reason: (body.reason as string).trim() } : {}) });
      return json({ ok: true });
    } catch (error) { return fail(error instanceof Error ? error.message : "ดำเนินการไม่สำเร็จ", 409); }
  }
  if (!["saveEvent", "regenMcKey", "setRole", "unbindJudge"].includes(body.action) &&
    (await getStage()).result_status === "certified") return fail("รับรองผลแล้ว กรุณาเปิดแก้ใบคะแนนหรือเริ่มรอบใหม่", 409);
  switch (body.action) {
    case "saveEvent": {
      await update("events", { id: 1 }, pick<EventInfo>(body.patch as Record<string, unknown>, EVENT_FIELDS));
      break;
    }
    case "regenMcKey": {
      await update("events", { id: 1 }, { mc_key: randomUUID().replace(/-/g, "").slice(0, 16) });
      break;
    }
    case "saveCriteria": {
      const items = body.items as Partial<Criterion>[];
      if (!items.length) return fail("ต้องมีหัวข้อการให้คะแนนอย่างน้อย 1 หัวข้อ");
      const existing = await getCriteria();
      const keep = new Set(items.map((i) => i.id).filter(Boolean));
      for (const c of existing) {
        if (!keep.has(c.id)) {
          await remove("scores", { criterion_id: c.id });
          await remove("criteria", { id: c.id });
        }
      }
      await upsert(
        "criteria",
        items.map((c, i) => ({
          id: c.id || randomUUID(),
          sort: i + 1,
          name: String(c.name ?? "").trim() || `หัวข้อ ${i + 1}`,
          max_score: Math.max(1, Math.round(Number(c.max_score) || 0)),
          description: String(c.description ?? ""),
        })),
        ["id"],
      );
      break;
    }
    case "saveJudge": {
      const j = body.judge as Partial<Judge>;
      const fields = { name: String(j.name ?? "").trim(), title: String(j.title ?? ""), photo_url: j.photo_url ?? null };
      if (!fields.name) return fail("กรุณาใส่ชื่อกรรมการ");
      if (j.id) await update("judges", { id: j.id }, fields);
      else {
        const all = await getJudges();
        await insert("judges", { ...fields, sort: all.length + 1, invite_code: code(), line_user_id: null, line_name: null });
      }
      break;
    }
    case "deleteJudge": {
      await remove("scores", { judge_id: id });
      await remove("submissions", { judge_id: id });
      await remove("judges", { id });
      break;
    }
    case "setRole": {
      const uid = body.lineUserId as string;
      const role = body.role as string;
      if (!(await select<Member>("members", { line_user_id: uid })).length) return fail("ไม่พบสมาชิก");
      // role: user | admin | judge:<seatId>
      if (role === "user" || role === "admin") {
        await update("members", { line_user_id: uid }, { role });
        await update("judges", { line_user_id: uid }, { line_user_id: null, line_name: null });
      } else if (role.startsWith("judge:")) {
        const seatId = role.slice(6);
        const m = (await select<Member>("members", { line_user_id: uid }))[0];
        await update("judges", { line_user_id: uid }, { line_user_id: null, line_name: null });
        await update("judges", { id: seatId }, { line_user_id: uid, line_name: m.name });
      } else return fail("สิทธิ์ไม่ถูกต้อง");
      break;
    }
    case "unbindJudge": {
      await update("judges", { id }, { line_user_id: null, line_name: null, invite_code: code() });
      break;
    }
    case "createTeam": {
      const teams = await select<Team>("teams", { status: "approved" });
      await insert("teams", {
        name: "ทีมใหม่", photo_url: null, bio: "", act_title: "", act_desc: "", member_count: 3, members: "",
        lead_name: "", lead_phone: "", lead_line: "", department: "",
        ...pick<Team>((body.patch as Record<string, unknown>) ?? {}, TEAM_FIELDS),
        line_user_id: `admin-${randomUUID()}`,
        status: "approved",
        perform_order: teams.length + 1,
        created_at: new Date().toISOString(),
      });
      break;
    }
    case "updateTeam": {
      const patch = pick<Team>(body.patch as Record<string, unknown>, TEAM_FIELDS);
      await update("teams", { id }, patch);
      if (id && (patch.status === "approved" || "act_title" in patch || "act_desc" in patch)) {
        after(() => fillActTranslations(id));
      }
      break;
    }
    case "deleteTeam": {
      await remove("scores", { team_id: id });
      await remove("submissions", { team_id: id });
      await remove("teams", { id });
      break;
    }
    case "reorder": {
      const ids = body.ids as string[];
      for (let i = 0; i < ids.length; i++) await update("teams", { id: ids[i] }, { perform_order: i + 1 });
      break;
    }
    case "shuffle": {
      const teams = await select<Team>("teams", { status: "approved" });
      const ids = teams.map((t) => t.id).sort(() => Math.random() - 0.5);
      for (let i = 0; i < ids.length; i++) await update("teams", { id: ids[i] }, { perform_order: i + 1 });
      break;
    }
    case "stage": {
      const op = body.op as string;
      if (op === "start") {
        if (!id) return fail("ไม่พบทีม");
        await pulse({ current_team_id: id, phase: "scoring", started_at: new Date().toISOString() });
        return json({ ok: true });
      }
      if (op === "close") await pulse({ phase: "closed" });
      else if (op === "reopen") await pulse({ phase: "scoring" });
      else if (op === "idle") await pulse({ phase: "idle", current_team_id: null, started_at: null });
      else if (op === "finish") {
        await pulse({ phase: "finished", current_team_id: null });
      }
      return json({ ok: true });
    }
    case "clearScores": {
      if (id) {
        await remove("scores", { team_id: id });
        await remove("submissions", { team_id: id });
      } else {
        await remove("scores", {});
        await remove("submissions", {});
        await update("stage_state", { id: 1 }, { phase: "idle", current_team_id: null, started_at: null });
      }
      break;
    }
    default:
      return fail("unknown action");
  }
  if (body.action === "saveEvent" || body.action === "saveCriteria") after(fillTranslations);
  await pulse();
  return json({ ok: true });
}
