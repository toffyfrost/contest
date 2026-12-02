"use client";
import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { readJson, useLive } from "@/lib/client";
import type { PublicData } from "@/lib/public-types";
import { Leaderboard } from "@/components/leaderboard";
import { OnStage, seatsFor } from "@/components/stage";
import { FerrisWheel } from "@/components/wheel";
import { Loading, Notice, Offline, Photo } from "@/components/ui";

export default function McPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Mc />
    </Suspense>
  );
}

function Mc() {
  const k = useSearchParams().get("k") ?? "";
  const { data, error, online } = useLive(
    async () => readJson<PublicData>(await fetch(`/api/public?k=${encodeURIComponent(k)}`, { cache: "no-store" })),
    3000,
  );

  const derived = useMemo(() => {
    if (!data) return null;
    const subs = data.submissions ?? [];
    const judgeIds = data.judges.map((j) => j.id);
    const done = new Set(
      data.lineup.filter((t) => judgeIds.length > 0 && judgeIds.every((j) => subs.some((s) => s.team_id === t.id && s.judge_id === j))).map((t) => t.id),
    );
    const lit = new Set(subs.filter((s) => s.team_id === data.stage.current_team_id).map((s) => s.judge_id));
    return { done, lit };
  }, [data]);

  if (!k) return <main className="p-5"><Notice tone="error">ลิงก์พิธีกรไม่ครบ ขอลิงก์จากแอดมิน</Notice></main>;
  if (error) return <main className="p-5"><Notice tone="error">{error}</Notice></main>;
  if (!data || !derived) return <Loading />;

  const { event, stage, lineup, judges, rows, criteria } = data;
  const live = lineup.find((t) => t.id === stage.current_team_id) ?? null;
  const liveIdx = live ? lineup.indexOf(live) : -1;
  const next = lineup.slice(liveIdx + 1).find((t) => !derived.done.has(t.id)) ?? lineup.find((t) => !derived.done.has(t.id) && t.id !== live?.id);

  return (
    <main className="mx-auto max-w-7xl px-4 pb-10 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
      <Offline online={online} />
      <header className="flex items-center justify-between gap-3 py-2">
        <div>
          <p className="text-sm text-haze">พิธีกร</p>
          <h1 className="font-display text-xl text-amber sm:text-2xl">{event.name}</h1>
        </div>
        <span className="text-right text-sm text-haze tabular">
          {derived.done.size}/{lineup.length} ทีม
          <br />
          <span className={event.show_board ? "text-mint" : "text-dim"}>{event.show_board ? "ผู้ชมเห็นคะแนน" : "ผู้ชมยังไม่เห็นคะแนน"}</span>
        </span>
      </header>
      <div className="bulb-string -mx-4 mb-5 sm:-mx-6" aria-hidden />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="space-y-4">
          <OnStage team={live} stage={stage} judges={judges} lit={derived.lit} minutes={[event.act_minutes_min, event.act_minutes_max]} />
          {next && (
            <div className="flex items-center gap-3 rounded-2xl bg-night-2 p-4 ring-1 ring-rose/50">
              <Photo src={next.photo_url} name={next.name} size={48} />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-rose">ทีมถัดไป · ลำดับที่ {next.perform_order}</p>
                <p className="truncate font-semibold">{next.name}</p>
                <p className="truncate text-sm text-haze">{next.act_title}</p>
              </div>
            </div>
          )}
          <div className="hidden justify-center lg:flex">
            <FerrisWheel seats={seatsFor(lineup, stage, derived.done)} size={340} />
          </div>
        </section>

        <section>
          <h2 className="mb-3 font-display text-xl text-amber">อันดับสด</h2>
          {rows && criteria && (
            <Leaderboard rows={rows} criteria={criteria} judgeCount={judges.length} liveId={stage.current_team_id} breakdown />
          )}
          {criteria && (
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-dim">
              {criteria.map((c, i) => (
                <li key={c.id}>
                  ข้อ{i + 1} {c.name} ({c.max_score})
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
