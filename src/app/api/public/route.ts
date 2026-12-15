import { readActTranslations } from "@/lib/act-translation";
import { translationItems } from "@/lib/content-translation";
import { visibleRows } from "@/lib/results";
import { select } from "@/lib/db";
import { board, fail, getCriteria, getEvent, getJudges, getLineup, getStage, json, publicJudge, publicTeam } from "@/lib/contest";
import type { Submission } from "@/lib/types";

/**
 * Public event data. Rankings are included only when the admin has revealed
 * the board, or when the caller holds the MC key (`?k=`).
 */
export async function GET(req: Request) {
  const k = new URL(req.url).searchParams.get("k");
  const [event, stage, lineup, judges, criteria] = await Promise.all([getEvent(), getStage(), getLineup(), getJudges(), getCriteria()]);
  const { mc_key, ...publicEvent } = event;
  const mc = Boolean(k) && k === mc_key;
  if (k && !mc) return fail("ลิงก์พิธีกรไม่ถูกต้อง", 403);

  publicEvent.show_board = stage.result_status === "certified" && Boolean(stage.reveal_step);
  const base = {
    translationItems: await translationItems(event, criteria),
    event: publicEvent,
    stage,
    // the MC (holder of the key) also gets the member list so the next act can be introduced before it starts
    lineup: mc ? await readActTranslations(lineup.map(t => ({ ...publicTeam(t), members: t.members }))) : lineup.map(publicTeam),
    judges: judges.map(publicJudge),
    criteria,
    mc,
  };
  if (!mc && !publicEvent.show_board) return json({ ...base, rows: null, submissions: null });

  const b = await board();
  const subs = mc ? await select<Submission>("submissions") : null;
  const step = Math.min(stage.reveal_step ?? 0, b.step);
  const rows = mc ? b.rows : visibleRows(b.rows, step);
  return json({ ...base, rows, submissions: subs?.map(({ team_id, judge_id }) => ({ team_id, judge_id })) ?? null });
}
