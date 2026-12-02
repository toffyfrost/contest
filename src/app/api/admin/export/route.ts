import { isAdmin } from "@/lib/auth";
import { select } from "@/lib/db";
import { board, getJudges } from "@/lib/contest";
import type { Score, Submission } from "@/lib/types";

const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export async function GET() {
  if (!(await isAdmin())) return new Response("unauthorized", { status: 401 });
  const [{ rows, criteria }, judges, scores, subs] = await Promise.all([
    board(),
    getJudges(),
    select<Score>("scores"),
    select<Submission>("submissions"),
  ]);

  const lines: string[][] = [];
  lines.push(["สรุปผล (คะแนนเฉลี่ยกรรมการ)"]);
  lines.push(["อันดับ", "ทีม", ...criteria.map((c) => `${c.name} (${c.max_score})`), "คะแนนรวม", "กรรมการที่ส่งแล้ว"]);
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
  lines.push(["คะแนนรายกรรมการ"]);
  lines.push(["ทีม", "กรรมการ", ...criteria.map((c) => c.name), "รวม", "ส่งเมื่อ"]);
  for (const r of rows) {
    for (const j of judges) {
      const sub = subs.find((s) => s.team_id === r.team.id && s.judge_id === j.id);
      const vals = criteria.map((c) => scores.find((s) => s.team_id === r.team.id && s.judge_id === j.id && s.criterion_id === c.id)?.value);
      lines.push([
        r.team.name,
        j.name,
        ...vals.map((v) => (v === undefined ? "" : String(v))),
        String(vals.reduce<number>((a, b) => a + Number(b ?? 0), 0)),
        sub ? new Date(sub.submitted_at).toLocaleString("th-TH") : "ยังไม่ส่ง",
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
