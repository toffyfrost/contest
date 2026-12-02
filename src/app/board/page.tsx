"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { readJson, useLive } from "@/lib/client";
import type { PublicData } from "@/lib/public-types";
import { Leaderboard } from "@/components/leaderboard";
import { Loading, Offline, Photo, Title } from "@/components/ui";

export default function BoardPage() {
  const { data, online } = useLive(async () => readJson<PublicData>(await fetch("/api/public", { cache: "no-store" })), 5000);
  if (!data) return <Loading />;
  const { event, stage, lineup, rows, criteria, judges } = data;
  const live = lineup.find((t) => t.id === stage.current_team_id);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
      <Offline online={online} />
      <Link href="/" className="-ml-2 inline-flex h-10 items-center gap-1 rounded-lg px-2 text-sm text-haze hover:text-cream">
        <ArrowLeft className="size-4" /> หน้าแรก
      </Link>
      <div className="bulb-string -mx-4 my-4 sm:-mx-6" aria-hidden />
      <Title>{stage.phase === "finished" ? "ประกาศผล" : "อันดับคะแนน"}</Title>
      <p className="mt-1 text-haze">{event.name}</p>

      {live && (
        <div className="mt-6 flex items-center gap-4 rounded-2xl bg-amber/10 p-4 ring-1 ring-amber/60">
          <Photo src={live.photo_url} name={live.name} size={56} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber">กำลังแสดงบนเวที</p>
            <p className="truncate font-display text-xl">{live.name}</p>
            <p className="truncate text-sm text-haze">{live.act_title}</p>
          </div>
        </div>
      )}

      <div className="mt-6">
        {rows ? (
          <Leaderboard rows={rows} criteria={criteria} judgeCount={judges.length} liveId={stage.current_team_id} />
        ) : (
          <div className="rounded-2xl bg-night-2 p-8 text-center ring-1 ring-line">
            <p className="font-display text-2xl text-amber">ลุ้นกันต่อ…</p>
            <p className="mt-2 text-haze">ทีมงานจะเปิดเผยคะแนนตอนประกาศผล</p>
            {lineup.length > 0 && (
              <ul className="mt-6 grid gap-2 text-left">
                {lineup.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 text-[15px]">
                    <span className="w-6 text-right text-dim tabular">{t.perform_order}</span>
                    <Photo src={t.photo_url} name={t.name} size={32} />
                    <span className="truncate">{t.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
