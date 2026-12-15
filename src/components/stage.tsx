"use client";
import { performanceDisplay } from "@/lib/performance-display";
import { useLanguage } from "@/lib/language";
import { useEffect, useState } from "react";
import type { PublicTeam, StageState } from "@/lib/types";
import type { WheelSeat } from "./wheel";
import { JudgeBulbs, Photo, cx } from "./ui";

/** Elapsed act time, coloured against the allowed window. */
export function ActTimer({ startedAt, min, max, running }: { startedAt: string | null; min: number; max: number; running: boolean }) {
  const { t } = useLanguage();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);
  if (!startedAt) return <span className="font-display text-3xl text-dim tabular">0:00</span>;
  const s = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  const m = s / 60;
  const cls = m > max ? "text-ember" : m >= min ? "text-mint" : "text-cream";
  return (
    <span className={cx("font-display text-3xl tabular", cls)} title={t(`ช่วงเวลาที่กำหนด ${min}–${max} นาที`, `Time limit ${min}–${max} min`, `သတ်မှတ်ချိန် ${min}–${max} မိနစ်`)}>
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
    </span>
  );
}

export function seatsFor(lineup: PublicTeam[], stage: StageState, doneIds: Set<string>): WheelSeat[] {
  const liveIdx = lineup.findIndex((t) => t.id === stage.current_team_id);
  const nextIdx = liveIdx === -1 ? lineup.findIndex((t) => !doneIds.has(t.id)) : -1;
  return lineup.map((t, i) => ({
    id: t.id,
    label: String(t.perform_order ?? i + 1),
    state: i === liveIdx ? "live" : doneIds.has(t.id) ? "done" : i === nextIdx ? "next" : "waiting",
  }));
}

export function OnStage({
  team,
  stage,
  judges,
  lit,
  minutes,
  size = "lg",
}: {
  team: PublicTeam | null;
  stage: StageState;
  judges: { id: string; name: string }[];
  lit: Set<string>;
  minutes: [number, number];
  size?: "md" | "lg";
}) {
  const { t, lang } = useLanguage();
  const performance = performanceDisplay(team, lang);
  if (!team)
    return (
      <div className="rounded-3xl bg-night-2 p-6 ring-1 ring-line">
        <p className="font-display text-2xl text-dim">{stage.phase === "finished" ? t("จบการประกวด", "Contest ended", "ပြိုင်ပွဲပြီးပြီ") : t("ยังไม่มีทีมบนเวที", "No team on stage yet", "စင်ပေါ်တွင် အဖွဲ့မရှိသေးပါ")}</p>
      </div>
    );
  const scoring = stage.phase === "scoring";
  return (
    <div className={cx("rounded-3xl p-5 ring-1", scoring ? "bg-amber/10 ring-amber/70" : "bg-night-2 ring-line")}>
      <div className="flex items-center justify-between gap-3">
        <span className={cx("rounded-full px-3 py-1 text-[13px] font-bold", scoring ? "bg-amber text-night" : "bg-night-3 text-haze")}>
          {scoring ? t("บนเวที · เปิดให้คะแนน", "On stage · Scoring open", "စင်ပေါ်တွင် ဖျော်ဖြေနေသည် · အမှတ်ပေးနိုင်ပြီ") : t("ปิดรับคะแนนแล้ว", "Scoring closed", "အမှတ်ပေးချိန်ပြီးပြီ")}
        </span>
        <ActTimer startedAt={stage.started_at} min={minutes[0]} max={minutes[1]} running={scoring} />
      </div>
      <div className="mt-4 flex gap-4">
        <Photo src={team.photo_url} name={team.name} size={size === "lg" ? 104 : 72} />
        <div className="min-w-0">
          <p className="text-sm text-amber tabular">{t("ลำดับที่", "Act", "အလှည့်")} {team.perform_order}</p>
          <h2 className={cx("font-display leading-tight text-cream [text-wrap:balance]", size === "lg" ? "text-3xl" : "text-2xl")}>{team.name}</h2>
          <p className="text-haze">{performance.title}</p>
          {team.department && <p className="text-sm text-dim">{team.department} · {team.member_count} {t("คน", "people", "ဦး")}</p>}
        </div>
      </div>
      {performance.description && <p className="mt-3 text-[15px] leading-relaxed text-haze">{performance.description}</p>}
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-line/70 pt-4">
        <JudgeBulbs judges={judges} lit={lit} size={16} />
        <span className="text-sm text-haze tabular">
          {t("ส่งแล้ว", "Submitted", "ပို့ပြီး")} {lit.size}/{judges.length}
        </span>
      </div>
    </div>
  );
}
