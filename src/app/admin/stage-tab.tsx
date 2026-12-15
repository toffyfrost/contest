"use client";
import { adminTimestamp } from "./util";
import { useLanguage } from "@/lib/language";
import { useMemo, useState } from "react";
import { Check, Copy, Megaphone, Play, RotateCcw, Square, Trophy, Unlock } from "lucide-react";
import { publicOf } from "./util";
import type { Act, AdminData } from "./page";
import { Leaderboard } from "@/components/leaderboard";
import { OnStage, seatsFor } from "@/components/stage";
import { FerrisWheel } from "@/components/wheel";
import { Button, Photo, cx } from "@/components/ui";

export function StageTab({ d, act }: { d: AdminData; act: Act }) {
  const { t: tr, lang, content } = useLanguage();
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const lineup = useMemo(() => d.teams.filter((t) => t.status === "approved"), [d.teams]);
  const pubLineup = lineup.map(publicOf);
  const { stage, judges, submissions, event } = d;

  const done = useMemo(
    () => new Set(lineup.filter((t) => judges.length > 0 && judges.every((j) => submissions.some((s) => s.team_id === t.id && s.judge_id === j.id))).map((t) => t.id)),
    [lineup, judges, submissions],
  );
  const scored = (id: string) => submissions.filter((s) => s.team_id === id).length;
  const lit = new Set(submissions.filter((s) => s.team_id === stage.current_team_id).map((s) => s.judge_id));
  const live = lineup.find((t) => t.id === stage.current_team_id) ?? null;
  const liveIdx = live ? lineup.indexOf(live) : -1;
  const next = lineup.slice(liveIdx + 1).find((t) => scored(t.id) === 0) ?? lineup.find((t) => scored(t.id) === 0 && t.id !== live?.id);

  const run = async (key: string, body: Record<string, unknown>) => {
    setBusy(key);
    await act(body);
    setBusy(null);
  };
  const certified = stage.result_status === "certified";
  const step = stage.reveal_step ?? 0;
  const reopen = (teamId: string, judgeId: string) => {
    const team = lineup.find(t => t.id === teamId);
    const judge = judges.find(j => j.id === judgeId);
    const reason = prompt(tr(`เปิดให้ ${judge?.name} แก้คะแนนทีม ${team?.name} และย้ายเวทีมาที่ทีมนี้ ผลรับรองจะถูกยกเลิก กรุณาระบุเหตุผล`, `Allow ${judge?.name} to edit scores for ${team?.name} and bring this team back on stage. This revokes certification. Enter a reason.`, `${judge?.name} ကို ${team?.name} ၏ အမှတ်များ ပြင်ခွင့်ပေးပြီး ဤအသင်းကို စင်ပေါ်ပြန်တင်ပါမည်။ ရလဒ်အတည်ပြုချက် ပယ်ဖျက်ပါမည်။ အကြောင်းရင်း ရေးပါ။`))?.trim();
    if (reason) run("reopenSubmission", { action: "reopenSubmission", teamId, judgeId, reason });
  };
  const start = (id: string) => {
    if (certified) return;
    if (stage.phase === "scoring" && live && live.id !== id && !confirm(tr(`"${live.name}" ยังเปิดรับคะแนนอยู่ ต้องการเปลี่ยนไปทีมนี้เลยไหม?`, `Scoring is still open for “${live.name}”. Switch teams now?`, `“${live.name}” အတွက် အမှတ်ပေးနေဆဲပါ။ ယခု အသင်းပြောင်းမလား။`))) return;
    run(`start-${id}`, { action: "stage", op: "start", id });
  };

  const mcUrl = typeof window !== "undefined" ? `${window.location.origin}/mc?k=${event.mc_key}` : "";

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <section className="space-y-4">
        <OnStage
          team={live ? publicOf(live) : null}
          stage={stage}
          judges={judges}
          lit={lit}
          minutes={[event.act_minutes_min, event.act_minutes_max]}
        />

        {/* primary controls */}
        <div className="flex flex-wrap gap-2">
          {stage.phase === "scoring" && live ? (
            <Button tone="primary" size="lg" className="flex-1" busy={busy === "close"} onClick={() => run("close", { action: "stage", op: "close" })}>
              <Square className="size-5" /> {tr("ปิดรับคะแนน", "Close scoring", "အမှတ်ပေးခြင်း ပိတ်ရန်")} {lit.size < judges.length && <span className="font-normal tabular">({lit.size}/{judges.length})</span>}
            </Button>
          ) : next ? (
            <Button tone="live" size="lg" className="min-w-0 flex-1" busy={busy === `start-${next.id}`} onClick={() => start(next.id)}>
              <Play className="size-5 shrink-0" /> <span className="truncate">{tr("เริ่มการแสดง:", "Start performance:", "ဖျော်ဖြေမှုစရန်")} {next.name}</span>
            </Button>
          ) : null}
          {stage.phase === "closed" && live && (
            <Button size="lg" busy={busy === "reopen"} onClick={() => run("reopen", { action: "stage", op: "reopen" })}>
              <RotateCcw className="size-4" /> {tr("เปิดรับคะแนนอีกครั้ง", "Reopen scoring", "အမှတ်ပေးခြင်း ပြန်ဖွင့်ရန်")}
            </Button>
          )}
        </div>

        {live && judges.length > 0 && (
          <ul className="divide-y divide-line/60 rounded-2xl bg-night-2 ring-1 ring-line">
            {judges.map((j) => {
              const sub = submissions.find((s) => s.team_id === live.id && s.judge_id === j.id);
              return (
                <li key={j.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Photo src={j.photo_url} name={j.name} size={32} className="rounded-full" />
                  <span className="min-w-0 flex-1 truncate">{j.name}</span>
                  {!j.line_user_id && <span className="text-[13px] text-ember">{tr("ยังไม่เข้าระบบ", "Signed out", "မဝင်ရသေး")}</span>}
                  {sub ? (
                    <>
                      <span className="flex items-center gap-1 text-sm text-mint">
                        <Check className="size-4" /> {tr("ส่งแล้ว", "Submitted", "ပို့ပြီး")}
                      </span>
                      <Button size="sm" className="bg-transparent text-haze" title={tr("ให้กรรมการแก้คะแนนได้อีกครั้ง", "Allow judge to revise scores", "ဒိုင်ကို အမှတ်ပြင်ခွင့်ပေးရန်")} onClick={() => reopen(live.id, j.id)}>
                        <Unlock className="size-4" />
                        <span className="sr-only">{tr("ปลดล็อกให้แก้คะแนน", "Unlock scores for editing", "အမှတ်ပြင်ရန် ဖွင့်ပေးရန်")}</span>
                      </Button>
                    </>
                  ) : (
                    <span className="text-sm text-dim">{tr("รอคะแนน", "Awaiting scores", "အမှတ်စောင့်နေသည်")}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="rounded-2xl bg-night-2 p-4 ring-1 ring-line">
          <h2 className="font-display text-xl text-amber">{certified ? tr("รับรองผลแล้ว", "Certified results", "အတည်ပြုပြီး ရလဒ်") : tr("ผลชั่วคราว", "Provisional results", "ယာယီရလဒ်")} {tr("· ครบ", "· Completed", "· ပြီးစီး")} {done.size}/{lineup.length} {tr("ทีม", "teams", "အသင်း")}</h2>
          <p className="my-2 text-sm text-haze">{tr("ทีมถัดไป ·", "Up next ·", "နောက်အသင်း ·")} {next?.name ?? tr("ไม่มีคิวใหม่", "No more teams", "အသင်းမကျန်တော့ပါ")}</p>
          <div className="mb-4 overflow-x-auto">
            <table className="w-full whitespace-nowrap text-center text-sm">
              <caption className="text-left text-haze">{tr("แตะช่องที่ส่งแล้วเพื่อเปิดแก้ไข", "Tap a submitted score to reopen it for editing.", "ပြင်ခွင့်ပြန်ဖွင့်ရန် ပို့ပြီးသောအကွက်ကို နှိပ်ပါ။")}</caption>
              <thead><tr><th className="text-left">{tr("ทีม", "Team", "အသင်း")}</th>{judges.map(j => <th key={j.id} className="px-2">{j.name}</th>)}</tr></thead>
              <tbody>{lineup.map(t => <tr key={t.id} className="border-t border-line">
                <th className="text-left">{t.name}</th>
                {judges.map(j => <td key={j.id}>{submissions.some(x => x.team_id === t.id && x.judge_id === j.id)
                  ? <button disabled={!!busy} className="min-h-11 px-2 text-mint underline" onClick={() => reopen(t.id,j.id)}>{tr("ส่งแล้ว", "Submitted", "ပို့ပြီး")}</button>
                  : <span className="inline-block p-3 text-amber">{tr("ยังขาด", "Missing", "လိုနေသည်")}</span>}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
          {!certified ? <Button tone="live" disabled={!lineup.length || done.size !== lineup.length || !!busy} onClick={() => confirm(tr("รับรองผลและปิดรับคะแนนทุกทีม? ผลจะยังไม่แสดงต่อผู้ชม", "Certify results and close scoring for all teams? Results will remain hidden from the audience.", "ရလဒ်အတည်ပြုပြီး အသင်းအားလုံးအတွက် အမှတ်ပေးခြင်း ပိတ်မလား။ ပရိသတ်ကို မပြသေးပါ။")) && run("certify", {action:"certifyResults"})}>{tr("รับรองผลการแข่งขัน", "Certify results", "ရလဒ် အတည်ပြုရန်")}</Button>
            : <div className="space-y-2">
              <p aria-live="polite">{[tr("ยังไม่เปิดเผย", "Results hidden", "ရလဒ် မပြသေးပါ"),tr("ประกาศอันดับ 3 แล้ว", "Third place announced", "တတိယဆု ကြေညာပြီး"),tr("ประกาศถึงอันดับ 2 แล้ว", "Second and third places announced", "ဒုတိယဆုအထိ ကြေညာပြီး"),tr("ประกาศครบ 3 รางวัลแล้ว", "All three prizes announced", "ဆုသုံးဆုလုံး ကြေညာပြီး"),tr("แสดงตารางทั้งหมดแล้ว", "Full standings shown", "အဆင့်ဇယားအပြည့် ပြပြီး")][step]}</p>
              {step < 4 && <Button tone="live" disabled={!!busy} onClick={() => confirm(tr("เปิดเผยผลขั้นถัดไปบนจอผู้ชม?", "Reveal the next result on the audience screen?", "ပရိသတ်ဖန်သားပြင်တွင် နောက်ရလဒ် ပြမလား။")) && run("reveal",{action:"revealResults",step:step+1})}>{[tr("ประกาศอันดับ 3", "Announce third place", "တတိယဆု ကြေညာရန်"),tr("ประกาศอันดับ 2", "Announce second place", "ဒုတိယဆု ကြေညာရန်"),tr("ประกาศอันดับ 1", "Announce first place", "ပထမဆု ကြေညာရန်"),tr("แสดงตารางทั้งหมด", "Show full standings", "အဆင့်ဇယားအပြည့် ပြရန်")][step]}</Button>}
            </div>}
          <details className="mt-3 text-sm text-haze"><summary className="cursor-pointer">{tr("ประวัติการแก้ไขคะแนน", "Score edit history", "အမှတ်ပြင်ဆင်မှု မှတ်တမ်း")}</summary>
            {d.history?.filter(h => h.reason).map((h,i) => <p key={i} className="mt-2 border-t border-line py-2">{adminTimestamp(h.at, lang)} · {lineup.find(t => t.id === h.team_id)?.name} · {judges.find(j => j.id === h.judge_id)?.name} · {h.reason} {h.old_scores?.map(x => <span key={x.criterion_id} className="block">{content(d.criteria.find(c => c.id === x.criterion_id)?.name ?? "")} {tr("เดิม", "previously", "မူလ")} {x.value}</span>)}</p>)}
          </details>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              size="sm"
              onClick={async () => {
                await navigator.clipboard.writeText(mcUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
            >
              {copied ? <Check className="size-4 text-mint" /> : <Copy className="size-4" />} {tr("คัดลอกลิงก์พิธีกร", "Copy MC link", "အစီအစဉ်မှူးလင့်ခ် ကူးရန်")}
            </Button>
            <a href={mcUrl} target="_blank" className="inline-flex h-9 items-center gap-2 rounded-xl bg-night-3 px-3 text-sm font-semibold hover:bg-line">
              <Megaphone className="size-4" /> {tr("เปิดหน้าพิธีกร", "Open MC page", "အစီအစဉ်မှူးစာမျက်နှာ ဖွင့်ရန်")}
            </a>
            <a href="/board" target="_blank" className="inline-flex h-9 items-center gap-2 rounded-xl bg-night-3 px-3 text-sm font-semibold hover:bg-line">
              <Trophy className="size-4" /> {tr("หน้าอันดับผู้ชม", "Audience leaderboard", "ပရိသတ်အတွက် အဆင့်ဇယား")}
            </a>
            <a href={`/api/admin/export?lang=${lang}`} className="inline-flex h-9 items-center gap-2 rounded-xl bg-night-3 px-3 text-sm font-semibold hover:bg-line">
              {tr("ส่งออก CSV", "Export CSV", "CSV ထုတ်ယူရန်")}
            </a>
          </div>
        </div>

        <div>
          <h2 className="mb-3 font-display text-xl text-amber">{tr("อันดับสด", "Live rankings", "လက်ရှိအဆင့်များ")}</h2>
          <Leaderboard rows={d.rows} criteria={d.criteria} judgeCount={judges.length} liveId={stage.current_team_id} breakdown />
        </div>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
        <div className="flex justify-center">
          <FerrisWheel seats={seatsFor(pubLineup, stage, done)} size={300} onPick={certified ? undefined : start} />
        </div>
        <h2 className="font-display text-xl text-amber">{tr("ลำดับการแสดง", "Running order", "ဖျော်ဖြေမည့်အစီအစဉ်")}</h2>
        {lineup.length === 0 && <p className="text-haze">{tr("ยังไม่มีทีมที่ยืนยันแล้ว ไปที่แท็บ “ทีม” เพื่อยืนยันทีม", "No approved teams yet. Approve teams under Teams.", "အတည်ပြုထားသောအသင်း မရှိသေးပါ။ အသင်းများတွင် အတည်ပြုပါ။")}</p>}
        <ol className="space-y-2">
          {lineup.map((t) => {
            const isLive = t.id === live?.id;
            const n = scored(t.id);
            return (
              <li
                key={t.id}
                className={cx(
                  "flex items-center gap-3 rounded-2xl px-3 py-2.5 ring-1",
                  isLive ? "bg-amber/10 ring-amber/70" : done.has(t.id) ? "bg-night-2 ring-mint/30" : "bg-night-2 ring-line/70",
                )}
              >
                <span className="w-6 text-center font-display text-lg text-dim tabular">{t.perform_order}</span>
                <Photo src={t.photo_url} name={t.name} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{t.name}</p>
                  <p className="text-[13px] text-dim tabular">
                    {isLive ? <span className="text-amber">{tr("กำลังแสดง", "Performing", "ဖျော်ဖြေနေသည်")}</span> : done.has(t.id) ? <span className="text-mint">{tr("ครบ", "Complete", "ပြည့်စုံ")} {n}/{judges.length}</span> : n ? tr(`ได้คะแนน ${n}/${judges.length}`, `Scored ${n}/${judges.length}`, `အမှတ်ရပြီး ${n}/${judges.length}`) : tr("รอขึ้นเวที", "Waiting", "အလှည့်စောင့်နေသည်")}
                  </p>
                </div>
                {!isLive && !certified && (
                  <Button size="sm" tone={t.id === next?.id ? "live" : "quiet"} busy={busy === `start-${t.id}`} onClick={() => start(t.id)}>
                    <Play className="size-4" />
                    <span className="sr-only sm:not-sr-only">{n ? tr("แสดงใหม่", "Restart", "ပြန်စရန်") : tr("เริ่ม", "Start", "စရန်")}</span>
                  </Button>
                )}
              </li>
            );
          })}
        </ol>
      </aside>
    </div>
  );
}
