"use client";
import Link from "next/link";
import { performanceDisplay } from "@/lib/performance-display";
import { useLanguage } from "@/lib/language";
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

type LineupTeam = PublicData["lineup"][number];

/**
 * The next act in full, readable while the current act is still on stage (or before the first one starts),
 * so the MC never has to read the introduction out of the performance time.
 */
function NextBriefing({ team, minutes }: { team: LineupTeam; minutes: [number, number] }) {
  const { t, lang } = useLanguage();
  const performance = performanceDisplay(team, lang);
  const members = (team.members ?? "").split(/\n|,/).map((m) => m.trim()).filter(Boolean);
  const empty = !performance.description && !team.bio && members.length === 0;
  return (
    <article className="rounded-3xl bg-night-2 p-5 ring-2 ring-rose/60" aria-label={t("ข้อมูลทีมถัดไปสำหรับพิธีกร", "Next team briefing for the host", "အစီအစဉ်မှူးအတွက် နောက်အဖွဲ့ အချက်အလက်များ")}>
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-rose px-3 py-1 text-[13px] font-bold text-night">{t("ทีมถัดไป · ลำดับที่", "Up next · Act", "နောက်အဖွဲ့ · အလှည့်")} {team.perform_order}</span>
        <span className="text-sm text-haze">{t("อ่านเตรียมไว้ก่อนกดเริ่ม", "Read before starting the act", "မစတင်မီ ကြိုဖတ်ပါ")}</span>
      </div>
      <div className="mt-4 flex gap-4">
        <Photo src={team.photo_url} name={team.name} size={96} />
        <div className="min-w-0">
          <h2 className="font-display text-3xl leading-tight text-cream [text-wrap:balance]">{team.name}</h2>
          <p className="mt-1 text-lg text-amber">{performance.title}</p>
          <p className="mt-1 text-[15px] text-haze tabular">
            {[team.department, `${team.member_count} ${t("คน", "people", "ဦး")}`, t(`แสดง ${minutes[0]}–${minutes[1]} นาที`, `Duration ${minutes[0]}–${minutes[1]} min`, `ကြာချိန် ${minutes[0]}–${minutes[1]} မိနစ်`)].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>
      <div className="mt-4 space-y-4 text-[18px] leading-relaxed">
        {performance.description && (
          <section>
            <h3 className="text-sm font-semibold text-rose">{t("เกี่ยวกับการแสดง", "About the act", "ဖျော်ဖြေမှုအကြောင်း")}</h3>
            <p className="mt-1 whitespace-pre-line text-cream">{performance.description}</p>
          </section>
        )}
        {team.bio && (
          <section>
            <h3 className="text-sm font-semibold text-rose">{t("แนะนำทีม", "Team introduction", "အဖွဲ့မိတ်ဆက်")}</h3>
            <p className="mt-1 whitespace-pre-line text-cream">{team.bio}</p>
          </section>
        )}
        {members.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold text-rose">{t("สมาชิก", "Members", "အဖွဲ့ဝင်များ")}</h3>
            <ul className="mt-1.5 flex flex-wrap gap-2">
              {members.map((m, i) => (
                <li key={i} className="rounded-full bg-night-3 px-3 py-1 text-[16px]">
                  {m}
                </li>
              ))}
            </ul>
          </section>
        )}
        {empty && <p className="text-[16px] text-dim">{t("ทีมนี้ยังไม่ได้กรอกรายละเอียดการแสดง ขอข้อมูลจากหัวหน้าทีมก่อนขึ้นเวที", "No act details yet. Ask the team leader before the act starts.", "ဖျော်ဖြေမှုအသေးစိတ် မဖြည့်ရသေးပါ။ စင်ပေါ်မတက်မီ အဖွဲ့ခေါင်းဆောင်ကို မေးပါ။")}</p>}
      </div>
    </article>
  );
}

function Mc() {
  const { t, content } = useLanguage();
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
      data.lineup.filter((act) => judgeIds.length > 0 && judgeIds.every((j) => subs.some((s) => s.team_id === act.id && s.judge_id === j))).map((t) => t.id),
    );
    const lit = new Set(subs.filter((s) => s.team_id === data.stage.current_team_id).map((s) => s.judge_id));
    return { done, lit };
  }, [data]);

  if (!k) return <main className="p-5"><Notice tone="error">{t("ลิงก์พิธีกรไม่ครบ ขอลิงก์จากแอดมิน", "Incomplete host link. Ask the admin for a new one.", "အစီအစဉ်မှူးလင့်ခ် မပြည့်စုံပါ။ စီမံသူထံမှ လင့်ခ်အသစ် တောင်းပါ။")}</Notice></main>;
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
          <p className="text-sm text-haze">{t("พิธีกร", "Host", "အစီအစဉ်မှူး")}</p>
          <h1 className="font-display text-xl text-amber sm:text-2xl">{content(event.name)}</h1>
        </div>
        <span className="text-right text-sm text-haze tabular">
          {derived.done.size}/{lineup.length} {t("ทีม", "teams", "ဖွဲ့")}
          <br />
          <span className={event.show_board ? "text-mint" : "text-dim"}>{[t("ยังไม่ประกาศ", "Awaiting results", "မကြေညာရသေး"),t("ประกาศอันดับ 3", "3rd place announced", "တတိယဆု ကြေညာပြီး"),t("ประกาศถึงอันดับ 2", "3rd and 2nd announced", "တတိယနှင့် ဒုတိယဆု ကြေညာပြီး"),t("ประกาศครบ 3 รางวัล", "All 3 prizes announced", "ဆု ၃ ဆုလုံး ကြေညာပြီး"),t("เปิดตารางทั้งหมด", "Full standings visible", "အဆင့်အားလုံး ပြထားပြီး")][stage.reveal_step ?? 0]}</span>
        </span>
      </header>
      <Link href={"/mc/costume?k=" + encodeURIComponent(k)} className="mb-2 inline-flex min-h-11 items-center rounded-full bg-night-3 px-4 text-sm text-cream">
        {t("พิธีกรขวัญใจงานวัด", "Temple Fair Favourite MC", "ဘုရားပွဲ အချစ်တော် အစီအစဉ်မှူး")}
      </Link>
      <div className="bulb-string -mx-4 mb-5 sm:-mx-6" aria-hidden />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="space-y-4">
          <div className="rounded-2xl bg-night-2 p-4">
            <h2 className="font-display text-xl text-amber">{stage.result_status === "certified" ? t("ผลรับรองแล้ว", "Certified results", "အတည်ပြုပြီးသော ရလဒ်များ") : t("ผลชั่วคราว", "Provisional results", "ယာယီရလဒ်များ")}</h2>
            <p className="mt-1 text-lg">{t("คิวถัดไป", "Up next", "နောက်အလှည့်")} · {next?.name ?? t("ไม่มีคิวถัดไป", "No more acts", "နောက်အလှည့် မရှိပါ")}</p>
            {lineup.filter(t => !derived.done.has(t.id) && (t.id === live?.id || data.submissions?.some(s => s.team_id === t.id))).map(act =>
              <p key={act.id} className="mt-2 text-haze">{act.name} · {t("รอ", "Waiting for", "စောင့်နေသည်")} {judges.filter(j => !data.submissions?.some(s => s.team_id === act.id && s.judge_id === j.id)).map(j => j.name).join(" · ")}</p>)}
          </div>
          <OnStage team={live} stage={stage} judges={judges} lit={derived.lit} minutes={[event.act_minutes_min, event.act_minutes_max]} />
          {next && <NextBriefing team={next} minutes={[event.act_minutes_min, event.act_minutes_max]} />}
          <div className="hidden justify-center lg:flex">
            <FerrisWheel seats={seatsFor(lineup, stage, derived.done)} size={340} />
          </div>
        </section>

        <section>
          <h2 className="mb-3 font-display text-xl text-amber">{t("อันดับสด", "Live standings", "လက်ရှိအဆင့်များ")}</h2>
          {rows && criteria && (
            <Leaderboard rows={rows} criteria={criteria} judgeCount={judges.length} liveId={stage.current_team_id} breakdown />
          )}
          {criteria && (
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-dim">
              {criteria.map((c, i) => (
                <li key={c.id}>
                  {t("ข้อ", "No. ", "အမှတ်စဉ် ")}{i + 1} {content(c.name)} ({c.max_score})
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
