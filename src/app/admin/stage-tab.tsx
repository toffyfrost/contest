"use client";
import { useMemo, useState } from "react";
import { Check, Copy, Megaphone, Play, RotateCcw, Square, Trophy, Unlock } from "lucide-react";
import { publicOf } from "./util";
import type { Act, AdminData } from "./page";
import { Leaderboard } from "@/components/leaderboard";
import { OnStage, seatsFor } from "@/components/stage";
import { FerrisWheel } from "@/components/wheel";
import { Button, Photo, cx } from "@/components/ui";

export function StageTab({ d, act }: { d: AdminData; act: Act }) {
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
    const reason = prompt(`เปิดให้ ${judge?.name} แก้คะแนนทีม ${team?.name} และย้ายเวทีมาที่ทีมนี้ ผลรับรองจะถูกยกเลิก กรุณาระบุเหตุผล`)?.trim();
    if (reason) run("reopenSubmission", { action: "reopenSubmission", teamId, judgeId, reason });
  };
  const start = (id: string) => {
    if (certified) return;
    if (stage.phase === "scoring" && live && live.id !== id && !confirm(`"${live.name}" ยังเปิดรับคะแนนอยู่ ต้องการเปลี่ยนไปทีมนี้เลยไหม?`)) return;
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
              <Square className="size-5" /> ปิดรับคะแนน {lit.size < judges.length && <span className="font-normal tabular">({lit.size}/{judges.length})</span>}
            </Button>
          ) : next ? (
            <Button tone="live" size="lg" className="min-w-0 flex-1" busy={busy === `start-${next.id}`} onClick={() => start(next.id)}>
              <Play className="size-5 shrink-0" /> <span className="truncate">เริ่มการแสดง: {next.name}</span>
            </Button>
          ) : null}
          {stage.phase === "closed" && live && (
            <Button size="lg" busy={busy === "reopen"} onClick={() => run("reopen", { action: "stage", op: "reopen" })}>
              <RotateCcw className="size-4" /> เปิดรับคะแนนอีกครั้ง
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
                  {!j.line_user_id && <span className="text-[13px] text-ember">ยังไม่เข้าระบบ</span>}
                  {sub ? (
                    <>
                      <span className="flex items-center gap-1 text-sm text-mint">
                        <Check className="size-4" /> ส่งแล้ว
                      </span>
                      <Button size="sm" className="bg-transparent text-haze" title="ให้กรรมการแก้คะแนนได้อีกครั้ง" onClick={() => reopen(live.id, j.id)}>
                        <Unlock className="size-4" />
                        <span className="sr-only">ปลดล็อกให้แก้คะแนน</span>
                      </Button>
                    </>
                  ) : (
                    <span className="text-sm text-dim">รอคะแนน</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="rounded-2xl bg-night-2 p-4 ring-1 ring-line">
          <h2 className="font-display text-xl text-amber">{certified ? "รับรองผลแล้ว" : "ผลชั่วคราว"} · ครบ {done.size}/{lineup.length} ทีม</h2>
          <p className="my-2 text-sm text-haze">ทีมถัดไป · {next?.name ?? "ไม่มีคิวใหม่"}</p>
          <div className="mb-4 overflow-x-auto">
            <table className="w-full whitespace-nowrap text-center text-sm">
              <caption className="text-left text-haze">แตะช่องที่ส่งแล้วเพื่อเปิดแก้ไข</caption>
              <thead><tr><th className="text-left">ทีม</th>{judges.map(j => <th key={j.id} className="px-2">{j.name}</th>)}</tr></thead>
              <tbody>{lineup.map(t => <tr key={t.id} className="border-t border-line">
                <th className="text-left">{t.name}</th>
                {judges.map(j => <td key={j.id}>{submissions.some(x => x.team_id === t.id && x.judge_id === j.id)
                  ? <button disabled={!!busy} className="min-h-11 px-2 text-mint underline" onClick={() => reopen(t.id,j.id)}>ส่งแล้ว</button>
                  : <span className="inline-block p-3 text-amber">ยังขาด</span>}</td>)}
              </tr>)}</tbody>
            </table>
          </div>
          {!certified ? <Button tone="live" disabled={!lineup.length || done.size !== lineup.length || !!busy} onClick={() => confirm("รับรองผลและปิดรับคะแนนทุกทีม? ผลจะยังไม่แสดงต่อผู้ชม") && run("certify", {action:"certifyResults"})}>รับรองผลการแข่งขัน</Button>
            : <div className="space-y-2">
              <p aria-live="polite">{["ยังไม่เปิดเผย","ประกาศอันดับ 3 แล้ว","ประกาศถึงอันดับ 2 แล้ว","ประกาศครบ 3 รางวัลแล้ว","แสดงตารางทั้งหมดแล้ว"][step]}</p>
              {step < 4 && <Button tone="live" disabled={!!busy} onClick={() => confirm("เปิดเผยผลขั้นถัดไปบนจอผู้ชม?") && run("reveal",{action:"revealResults",step:step+1})}>{["ประกาศอันดับ 3","ประกาศอันดับ 2","ประกาศอันดับ 1","แสดงตารางทั้งหมด"][step]}</Button>}
            </div>}
          <details className="mt-3 text-sm text-haze"><summary className="cursor-pointer">ประวัติการแก้ไขคะแนน</summary>
            {d.history?.filter(h => h.reason).map((h,i) => <p key={i} className="mt-2 border-t border-line py-2">{new Date(h.at).toLocaleString("th-TH")} · {lineup.find(t => t.id === h.team_id)?.name} · {judges.find(j => j.id === h.judge_id)?.name} · {h.reason} {h.old_scores?.map(x => <span key={x.criterion_id} className="block">{d.criteria.find(c => c.id === x.criterion_id)?.name} เดิม {x.value}</span>)}</p>)}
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
              {copied ? <Check className="size-4 text-mint" /> : <Copy className="size-4" />} คัดลอกลิงก์พิธีกร
            </Button>
            <a href={mcUrl} target="_blank" className="inline-flex h-9 items-center gap-2 rounded-xl bg-night-3 px-3 text-sm font-semibold hover:bg-line">
              <Megaphone className="size-4" /> เปิดหน้าพิธีกร
            </a>
            <a href="/board" target="_blank" className="inline-flex h-9 items-center gap-2 rounded-xl bg-night-3 px-3 text-sm font-semibold hover:bg-line">
              <Trophy className="size-4" /> หน้าอันดับผู้ชม
            </a>
            <a href="/api/admin/export" className="inline-flex h-9 items-center gap-2 rounded-xl bg-night-3 px-3 text-sm font-semibold hover:bg-line">
              Export CSV
            </a>
          </div>
        </div>

        <div>
          <h2 className="mb-3 font-display text-xl text-amber">อันดับสด</h2>
          <Leaderboard rows={d.rows} criteria={d.criteria} judgeCount={judges.length} liveId={stage.current_team_id} breakdown />
        </div>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
        <div className="flex justify-center">
          <FerrisWheel seats={seatsFor(pubLineup, stage, done)} size={300} onPick={certified ? undefined : start} />
        </div>
        <h2 className="font-display text-xl text-amber">ลำดับการแสดง</h2>
        {lineup.length === 0 && <p className="text-haze">ยังไม่มีทีมที่ยืนยันแล้ว ไปที่แท็บ “ทีม” เพื่อยืนยันทีม</p>}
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
                    {isLive ? <span className="text-amber">กำลังแสดง</span> : done.has(t.id) ? <span className="text-mint">ครบ {n}/{judges.length}</span> : n ? `ได้คะแนน ${n}/${judges.length}` : "รอขึ้นเวที"}
                  </p>
                </div>
                {!isLive && !certified && (
                  <Button size="sm" tone={t.id === next?.id ? "live" : "quiet"} busy={busy === `start-${t.id}`} onClick={() => start(t.id)}>
                    <Play className="size-4" />
                    <span className="sr-only sm:not-sr-only">{n ? "แสดงใหม่" : "เริ่ม"}</span>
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
