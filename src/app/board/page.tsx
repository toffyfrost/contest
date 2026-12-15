"use client";
import { useLanguage } from "@/lib/language";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Maximize, Minimize, Trophy } from "lucide-react";
import { fmtScore, readJson, useLive } from "@/lib/client";
import type { PublicData } from "@/lib/public-types";
import { Leaderboard } from "@/components/leaderboard";
import { Loading, Offline, Photo, Title } from "@/components/ui";

export default function BoardPage() {
  const { t, content } = useLanguage();
  const { data, online } = useLive(async () => readJson<PublicData>(await fetch("/api/public", { cache: "no-store" })), 5000);
  const [screen, setScreen] = useState(false);
  useEffect(() => {
    const sync = () => setScreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  if (!data) return <Loading />;
  const { event, stage, lineup, rows, criteria, judges } = data;
  const live = lineup.find((t) => t.id === stage.current_team_id);

  const step = stage.reveal_step ?? 0;
  const award = rows?.filter(row => row.rank === 4 - step) ?? [];
  const podium = step > 0 && step < 4;
  const toggle = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (screen) setScreen(false);
    else {
      setScreen(true);
      try { await document.documentElement.requestFullscreen(); } catch { /* inline theatre mode */ }
    }
  };
  return (
    <main className={screen ? "theatre" : "mx-auto max-w-3xl px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6"}>
      <Offline online={online} />
      <button type="button" onClick={toggle} className="float-right inline-flex min-h-11 items-center gap-2 rounded-full bg-night-3 px-4 text-sm text-cream">
        {screen ? <><Minimize size={18}/> {t("ย่อจอ", "Exit fullscreen", "မျက်နှာပြင်ချုံ့ရန်")}</> : <><Maximize size={18}/> {t("เต็มจอ 16:9", "Fullscreen 16:9", "မျက်နှာပြင်အပြည့် 16:9")}</>}
      </button>
      {!screen && <Link href="/" className="-ml-2 inline-flex h-10 items-center gap-1 rounded-lg px-2 text-sm text-haze hover:text-cream">
        <ArrowLeft className="size-4" /> {t("หน้าแรก", "Home", "ပင်မ")}
      </Link>}
      <div className="bulb-string clear-both -mx-4 my-4 sm:-mx-6" aria-hidden />
      <Title>{stage.phase === "finished" ? t("ประกาศผล", "Results", "ရလဒ်များ") : t("อันดับคะแนน", "Standings", "အမှတ်အဆင့်များ")}</Title>
      <p className="mt-1 text-haze">{content(event.name)}</p>

      {live && (
        <div className="mt-6 flex items-center gap-4 rounded-2xl bg-amber/10 p-4 ring-1 ring-amber/60">
          <Photo src={live.photo_url} name={live.name} size={56} />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber">{t("กำลังแสดงบนเวที", "Now performing", "လက်ရှိဖျော်ဖြေနေသည်")}</p>
            <p className="truncate font-display text-xl">{live.name}</p>
            <p className="truncate text-sm text-haze">{live.act_title}</p>
          </div>
        </div>
      )}

      <div className="mt-6" aria-live="polite">
        {podium && <section key={step} className="award-stage">
          <Trophy className="mx-auto size-12 text-amber" aria-hidden />
          <p className="mt-3 font-display text-amber">{t("อันดับที่", "Place", "အဆင့်")} {4-step}</p>
          {award.length ? award.map(({team,score}) => <div key={team.id}>
            <h2 className="my-4 break-words font-display leading-snug">{team.name}</h2>
            <p className="tabular text-cream">{fmtScore(score)} {t("คะแนน", "points", "မှတ်")}</p>
          </div>) : <p className="mt-4 text-haze">{t("ไม่มีทีมในอันดับนี้", "No team in this place", "ဤအဆင့်တွင် အဖွဲ့မရှိပါ")}</p>}
        </section>}
        {rows ? (
          (!screen || !podium) &&
          <Leaderboard rowHeight={screen ? 96 : 76} rows={rows} criteria={criteria} judgeCount={judges.length} liveId={stage.current_team_id} />
        ) : (
          <div className="rounded-2xl bg-night-2 p-8 text-center ring-1 ring-line">
            <p className="font-display text-2xl text-amber">{t("ลุ้นกันต่อ…", "Stay tuned…", "ဆက်လက်စောင့်မျှော်ပါ…")}</p>
            <p className="mt-2 text-haze">{t("ทีมงานจะเปิดเผยคะแนนตอนประกาศผล", "Scores will appear when the results are announced.", "ရလဒ်ကြေညာချိန်တွင် အမှတ်များကို ပြသပါမည်။")}</p>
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
