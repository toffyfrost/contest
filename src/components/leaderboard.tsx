"use client";
import { useLanguage } from "@/lib/language";
import { useState } from "react";
import type { Criterion, RankRow } from "@/lib/types";
import { fmtScore } from "@/lib/client";
import { Photo, cx } from "./ui";

const MEDAL = ["text-amber", "text-cream", "text-rose"];

/**
 * Ranking that re-orders in place: every row keeps its identity and slides
 * to its new rank; a row whose score just changed holds an amber glow.
 */
export function Leaderboard({
  rows,
  criteria,
  judgeCount,
  liveId,
  breakdown = false,
  rowHeight = 76,
}: {
  rows: RankRow[];
  criteria: Criterion[];
  judgeCount: number;
  liveId?: string | null;
  breakdown?: boolean;
  rowHeight?: number;
}) {
  const { t, content } = useLanguage();
  const [prevRows, setPrevRows] = useState(rows);
  const [changed, setChanged] = useState<Map<string, number>>(new Map());
  const [gen, setGen] = useState(0);

  // compare against the previous render's rows (derived state, no effect)
  if (rows !== prevRows) {
    const before = new Map(prevRows.map((r) => [r.team.id, r.score]));
    const hits = new Map<string, number>();
    for (const r of rows) if (before.has(r.team.id) && before.get(r.team.id) !== r.score) hits.set(r.team.id, gen + 1);
    setPrevRows(rows);
    if (hits.size) {
      setGen(gen + 1);
      setChanged(hits);
    }
  }

  const h = breakdown ? rowHeight + 22 : rowHeight;

  return (
    <ol className="relative" style={{ height: rows.length * (h + 8) }} aria-label={t("อันดับคะแนน", "Standings", "အမှတ်အဆင့်များ")}>
      {rows.map((r, i) => {
        const live = r.team.id === liveId;
        return (
          <li
            key={r.team.id}
            className="absolute inset-x-0"
            style={{ transform: `translateY(${i * (h + 8)}px)`, transition: "transform 900ms var(--ease-out-expo)", height: h }}
          >
            <div
              key={changed.get(r.team.id)}
              className={cx(
                "flex h-full items-center gap-3 rounded-2xl px-3 sm:gap-4 sm:px-4",
                live ? "bg-amber/12 ring-1 ring-amber/70" : "bg-night-2 ring-1 ring-line/70",
                changed.has(r.team.id) && "row-changed",
              )}
            >
              <span className={cx("w-8 shrink-0 text-center font-display text-2xl tabular", r.rank && r.rank <= 3 ? MEDAL[r.rank - 1] : "text-dim")}>
                {r.rank ?? "–"}
              </span>
              <Photo src={r.team.photo_url} name={r.team.name} size={breakdown ? 52 : 46} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">
                  {r.team.name}
                  {live && <span className="ml-2 rounded-full bg-amber px-2 py-0.5 align-middle text-[11px] font-bold text-night">{t("บนเวที", "On stage", "စင်ပေါ်တွင်")}</span>}
                </p>
                <p className="truncate text-[13px] text-dim">
                  {r.team.act_title}
                  {judgeCount > 0 && <span className="tabular"> · {t("กรรมการส่ง", "Judges in", "ပို့ပြီးဒိုင်")} {r.submitted}/{judgeCount}</span>}
                </p>
                {breakdown && (
                  <p className="mt-1 flex gap-3 overflow-x-auto text-[12px] text-haze tabular">
                    {criteria.map((c, ci) => (
                      <span key={c.id} title={content(c.name)} className="shrink-0">
                        {t("ข้อ", "No. ", "အမှတ်စဉ် ")}{ci + 1} {r.submitted ? fmtScore(r.byCriterion[c.id], 1) : "–"}
                      </span>
                    ))}
                  </p>
                )}
              </div>
              <span className={cx("shrink-0 font-display text-2xl tabular sm:text-3xl", r.score === null ? "text-dim" : "text-cream")}>{fmtScore(r.score)}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
