"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Lock, Minus, Plus } from "lucide-react";
import { lineFetch, postJson, readJson, useLive } from "@/lib/client";
import type { Criterion, PublicTeam, StageState } from "@/lib/types";
import { Button, Field, Input, Loading, Notice, Offline, Photo, Title, cx } from "@/components/ui";

interface Judging {
  judge: { id: string; name: string; title: string; photo_url: string | null };
  current: PublicTeam | null;
  values: Record<string, number>;
  submitted: boolean;
  progress: { done: number; total: number };
}
interface Me {
  user: { name: string };
  event: { name: string };
  criteria: Criterion[];
  stage: StageState;
  judging: Judging | null;
}

export default function JudgePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Judge />
    </Suspense>
  );
}

function Judge() {
  const params = useSearchParams();
  const { data, error, online, refresh } = useLive(async () => readJson<Me>(await lineFetch("/api/me")), 4000);

  if (error) return <main className="mx-auto max-w-xl p-5"><Notice tone="error">{error}</Notice></main>;
  if (!data) return <Loading label="กำลังเชื่อมต่อ LINE…" />;
  if (!data.judging) return <Bind initial={params.get("code") ?? ""} onDone={refresh} eventName={data.event.name} />;

  return (
    <>
      <Offline online={online} />
      <Sheet key={JSON.stringify([data.judging.judge.id, data.stage.current_team_id, data.stage.started_at, data.judging.submitted])} me={data} judging={data.judging} refresh={refresh} />
    </>
  );
}

function Bind({ initial, onDone, eventName }: { initial: string; onDone: () => void; eventName: string }) {
  const [code, setCode] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const tried = useRef(false);

  async function go(c = code) {
    setBusy(true);
    setErr(null);
    try {
      await postJson("/api/me", { action: "bindJudge", code: c }, true);
      onDone();
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (initial && !tried.current) {
      tried.current = true;
      go(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center px-5">
      <div className="bulb-string mb-8" aria-hidden />
      <Title>ห้องกรรมการ</Title>
      <p className="mt-2 text-haze">{eventName} · ใส่รหัสกรรมการ 6 หลักที่ได้รับจากแอดมิน</p>
      <form
        className="mt-6 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <Field label="รหัสกรรมการ">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="one-time-code"
            className="h-14 text-center font-semibold tracking-[0.3em] text-2xl tabular"
          />
        </Field>
        {err && <Notice tone="error">{err}</Notice>}
        <Button tone="primary" size="lg" className="w-full" busy={busy} disabled={code.length < 6}>
          เข้าห้องกรรมการ
        </Button>
      </form>
    </main>
  );
}

function Sheet({ me, judging, refresh }: { me: Me; judging: Judging; refresh: () => Promise<void> }) {
  const { stage, criteria } = me;
  const team = judging.current;
  const storageKey = JSON.stringify(["contest-draft", judging.judge.id, team?.id, stage.started_at]);
  const [pending, setPending] = useState(() => {
    if (judging.submitted || !team) return null;
    try {
      const draft = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (!draft || typeof draft !== "object" || Array.isArray(draft)) return null;
      return Object.fromEntries(criteria.flatMap(c => {
        const v = draft[c.id];
        return Number.isInteger(v) && v >= 0 && v <= c.max_score ? [[c.id, Number(v)]] : [];
      })) as Record<string, number>;
    } catch { return null; }
  });
  const [values, setValues] = useState<Record<string, number>>({ ...judging.values, ...pending });
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const queue = useRef(Promise.resolve());
  const submitting = useRef(false);

  const open = stage.phase === "scoring" && !judging.submitted && team;
  const total = criteria.reduce((a, c) => a + (values[c.id] ?? 0), 0);
  const max = criteria.reduce((a, c) => a + c.max_score, 0);
  const complete = criteria.length > 0 && criteria.every((c) => values[c.id] !== undefined);

  useEffect(() => {
    if (judging.submitted) {
      try { localStorage.removeItem(storageKey); } catch {}
    }
    if (!open || !pending || busy) return;
    let active = true;
    const again = () => setRetry(n => n + 1);
    window.addEventListener("online", again);
    const timer = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        if (!active || submitting.current) return;
        try {
          await postJson("/api/me", { action: "score", teamId: open.id, values: pending, submit: false }, true);
          if (!active) return;
          setPending(null);
          setFailed(false);
          try { localStorage.removeItem(storageKey); } catch {}
        } catch {
          if (active) setFailed(true);
        }
      });
    }, 550);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("online", again);
    };
  }, [busy, judging.submitted, open, pending, retry, storageKey]);

  function setValue(c: Criterion, v: number) {
    if (submitting.current) return;
    const next = { ...values, [c.id]: Math.max(0, Math.min(c.max_score, Math.round(v))) };
    setValues(next);
    setPending(next);
    setFailed(false);
    setConfirm(false);
    setErr(null);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); }
    catch { setErr("เก็บร่างในเครื่องไม่ได้ กรุณารอให้บันทึกสำเร็จก่อนปิดหน้านี้"); }
  }

  async function submit() {
    if (!confirm) return setConfirm(true);
    if (submitting.current || !open || !complete) return;
    submitting.current = true;
    setBusy(true);
    setErr(null);
    try {
      await postJson("/api/me", { action: "score", teamId: open.id, values, submit: true }, true);
      setPending(null);
      try { localStorage.removeItem(storageKey); } catch {}
      await refresh();
    } catch (x) {
      setErr((x as Error).message);
      setConfirm(false);
      await refresh();
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl pb-48">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-night/90 px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <Photo src={judging.judge.photo_url} name={judging.judge.name} size={36} className="rounded-full" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{judging.judge.name}</p>
          <p className="text-[13px] text-dim tabular">
            ให้คะแนนแล้ว {judging.progress.done}/{judging.progress.total} ทีม
          </p>
        </div>
        <PhaseChip stage={stage} submitted={judging.submitted} />
      </header>

      {!team ? (
        <section className="grid min-h-[70dvh] place-items-center px-5 text-center">
          <div>
            <div className="bulb-string mx-auto mb-6 w-40" aria-hidden />
            <p className="font-display text-2xl text-amber">{stage.phase === "finished" ? "การประกวดจบแล้ว" : "รอทีมขึ้นเวที"}</p>
            <p className="mt-2 text-haze">{stage.phase === "finished" ? "ขอบคุณกรรมการทุกท่าน" : "เมื่อแอดมินกดเริ่มการแสดง ข้อมูลทีมจะขึ้นที่นี่ทันที"}</p>
          </div>
        </section>
      ) : (
        <>
          <section className="rise px-5 pt-5" key={team.id}>
            <div className="flex gap-4">
              <Photo src={team.photo_url} name={team.name} size={88} />
              <div className="min-w-0">
                <p className="text-sm text-amber tabular">ลำดับที่ {team.perform_order ?? "–"}</p>
                <h1 className="font-display text-2xl leading-tight text-cream [text-wrap:balance]">{team.name}</h1>
                <p className="mt-0.5 text-haze">{team.act_title}</p>
              </div>
            </div>
            {(team.act_desc || team.bio) && (
              <details className="mt-3 text-[15px] text-haze">
                <summary className="cursor-pointer text-sm text-sky">รายละเอียดทีม</summary>
                {team.act_desc && <p className="mt-2">{team.act_desc}</p>}
                {team.bio && <p className="mt-2 text-dim">{team.bio}</p>}
                <p className="mt-2 text-dim tabular">สมาชิก {team.member_count} คน{team.department ? ` · ${team.department}` : ""}</p>
              </details>
            )}
          </section>

          <ol className="mt-6 space-y-3 px-5">
            {criteria.map((c, i) => (
              <ScoreRow key={c.id} index={i + 1} c={c} value={values[c.id]} disabled={!open || busy} onChange={(v) => setValue(c, v)} />
            ))}
          </ol>

          {err && <div className="mt-4 px-5"><Notice tone="error">{err}</Notice></div>}

          <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-night/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
            {open && <div role="status" className="mx-auto mb-2 max-w-xl text-sm text-haze">
              {busy ? "กำลังส่งคะแนน…" : failed ? <button className="min-h-11 text-amber underline" onClick={() => { setFailed(false); setRetry(n => n + 1); }}>บันทึกไม่สำเร็จ · แตะเพื่อลองใหม่</button> : pending ? "กำลังบันทึกร่าง…" : Object.keys(values).length ? "บันทึกร่างแล้ว" : "เลื่อนเพื่อให้คะแนน หรือแตะ 0"}
            </div>}
            <div className="mx-auto flex max-w-xl items-center gap-4">
              <div className="shrink-0">
                <p className="text-[13px] text-dim">รวม</p>
                <p className="font-display text-3xl leading-none text-amber tabular">
                  {total}
                  <span className="text-base text-dim">/{max}</span>
                </p>
              </div>
              {judging.submitted ? (
                <p className="flex flex-1 items-center justify-end gap-2 text-mint">
                  <Lock className="size-4" /> ส่งคะแนนแล้ว
                </p>
              ) : open ? (
                <Button tone={confirm ? "live" : "primary"} size="lg" className="flex-1" busy={busy} disabled={!complete} onClick={submit}>
                  {!complete ? "ให้คะแนนให้ครบทุกข้อ" : confirm ? `ยืนยันส่ง ${total} คะแนน` : "ส่งคะแนน"}
                </Button>
              ) : (
                <p className="flex-1 text-right text-haze">ปิดรับคะแนนทีมนี้แล้ว</p>
              )}
            </div>
          </div>
        </>
      )}
    </main>
  );
}

function PhaseChip({ stage, submitted }: { stage: StageState; submitted: boolean }) {
  const [text, cls] =
    submitted && stage.phase === "scoring"
      ? ["ส่งแล้ว", "bg-mint/15 text-mint"]
      : stage.phase === "scoring"
        ? ["เปิดให้คะแนน", "bg-amber text-night"]
        : stage.phase === "closed"
          ? ["ปิดรับคะแนน", "bg-night-3 text-haze"]
          : stage.phase === "finished"
            ? ["จบการประกวด", "bg-night-3 text-haze"]
            : ["รอเริ่ม", "bg-night-3 text-haze"];
  return <span className={cx("shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold", cls)}>{text}</span>;
}

function ScoreRow({ c, value, onChange, disabled, index }: { c: Criterion; value: number | undefined; onChange: (v: number) => void; disabled: boolean; index: number }) {
  const set = value !== undefined;
  const v = value ?? 0;
  const pct = (v / c.max_score) * 100;
  return (
    <li className={cx("rounded-2xl bg-night-2 p-4 ring-1 transition-colors", set ? "ring-line" : "ring-rose/40")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold leading-snug">
            <span className="mr-1.5 text-dim tabular">{index}.</span>
            {c.name}
          </p>
          {c.description && (
            <details className="mt-1">
              <summary className="cursor-pointer text-[13px] text-sky">เกณฑ์พิจารณา</summary>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-haze">{c.description}</p>
            </details>
          )}
        </div>
        <p className="shrink-0 text-right font-display text-3xl leading-none tabular">
          <span className={set ? "text-amber" : "text-dim"}>{set ? v : "–"}</span>
          <span className="text-sm text-dim">/{c.max_score}</span>
        </p>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          disabled={disabled || (set && v <= 0)}
          onClick={() => onChange(set ? v - 1 : 0)}
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-night-3 transition active:scale-95 disabled:opacity-35"
          aria-label={`${set ? "ลดคะแนน" : "ให้ศูนย์คะแนน"} ${c.name}`}
        >
          {set ? <Minus className="size-5" /> : "0"}
        </button>
        <input
          type="range"
          min={0}
          max={c.max_score}
          step={1}
          value={v}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={c.name}
          className="score-range min-w-0 h-12 flex-1"
          style={{ "--pct": `${pct}%` } as React.CSSProperties}
        />
        <button
          type="button"
          disabled={disabled || v >= c.max_score}
          onClick={() => onChange(set ? v + 1 : c.max_score)}
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-night-3 transition active:scale-95 disabled:opacity-35"
          aria-label={`เพิ่มคะแนน ${c.name}`}
        >
          <Plus className="size-5" />
        </button>
      </div>
    </li>
  );
}
