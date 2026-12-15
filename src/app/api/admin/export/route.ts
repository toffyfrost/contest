import { translationItems } from "@/lib/content-translation";
import { languageOf, translateContent } from "@/lib/translations";
import { isAdmin } from "@/lib/auth";
import { select } from "@/lib/db";
import { board, getJudges, getEvent } from "@/lib/contest";
import type { Score, Submission } from "@/lib/types";

const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("unauthorized", { status: 401 });
  const [{ rows, criteria }, judges, scores, subs] = await Promise.all([
    board(),
    getJudges(),
    select<Score>("scores"),
    select<Submission>("submissions"),
  ]);

  const dictionary = new Map((await translationItems(await getEvent(), criteria)).map(item => [item.source, item]));
  const lang = languageOf(new URL(req.url).searchParams.get("lang")) ?? "th";
  const t = (th: string, en: string, my: string) => ({ th, en, my })[lang];
  const lines: string[][] = [];
  lines.push([t("สรุปผล (คะแนนเฉลี่ยกรรมการ)", "Results (judges’ average)", "ရလဒ် (ဒိုင်များ၏ ပျမ်းမျှအမှတ်)")]);
  lines.push([t("อันดับ", "Rank", "အဆင့်"), t("ทีม", "Team", "အဖွဲ့"), ...criteria.map((c) => `${translateContent(c.name, lang, dictionary)} (${c.max_score})`), t("คะแนนรวม", "Total score", "စုစုပေါင်းအမှတ်"), t("กรรมการที่ส่งแล้ว", "Judges submitted", "အမှတ်ပေးပြီးသော ဒိုင်များ")]);
  for (const r of rows) {
    lines.push([
      String(r.rank ?? "-"),
      r.team.name,
      ...criteria.map((c) => (r.byCriterion[c.id] ?? 0).toFixed(2)),
      r.score === null ? "-" : r.score.toFixed(2),
      `${r.submitted}/${judges.length}`,
    ]);
  }
  lines.push([]);
  lines.push([t("คะแนนรายกรรมการ", "Scores by judge", "ဒိုင်တစ်ဦးချင်းစီ၏ အမှတ်များ")]);
  lines.push([t("ทีม", "Team", "အဖွဲ့"), t("กรรมการ", "Judge", "ဒိုင်"), ...criteria.map((c) => translateContent(c.name, lang, dictionary)), t("รวม", "Total", "စုစုပေါင်း"), t("ส่งเมื่อ", "Submitted at", "ပေးပို့ချိန်")]);
  for (const r of rows) {
    for (const j of judges) {
      const sub = subs.find((s) => s.team_id === r.team.id && s.judge_id === j.id);
      const vals = criteria.map((c) => scores.find((s) => s.team_id === r.team.id && s.judge_id === j.id && s.criterion_id === c.id)?.value);
      lines.push([
        r.team.name,
        j.name,
        ...vals.map((v) => (v === undefined ? "" : String(v))),
        String(vals.reduce<number>((a, b) => a + Number(b ?? 0), 0)),
        sub ? new Date(sub.submitted_at).toLocaleString({th:"th-TH",en:"en-GB",my:"my-MM"}[lang], {timeZone:"Asia/Bangkok"}) : t("ยังไม่ส่ง", "Not submitted", "မပို့ရသေးပါ"),
      ]);
    }
  }
  const csv = "﻿" + lines.map((l) => l.map(cell).join(",")).join("\r\n");
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="contest-results.csv"`,
    },
  });
}
