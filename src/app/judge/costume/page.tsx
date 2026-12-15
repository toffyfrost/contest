"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LineLoginNotice } from "@/components/line-login-notice";
import { Button, Field, Input, Loading, Notice, Offline, Photo, Title } from "@/components/ui";
import { LineLoginRequired, lineFetch, postJson, readJson, useLive } from "@/lib/client";
import { useLanguage } from "@/lib/language";

interface SheetData {
  phase: string;
  contestants: { id: string; bib: number; real_name: string; nickname: string; department: string; photo_url: string | null }[];
  criteria: { id: string; name: string; description?: string; max_score: number }[];
  sheet: { contestant_id: string; criterion_id: string; value: number }[];
  submitted: boolean;
}

const endpoint = "/api/costume/judge";

export default function CostumeJudge() {
  const { t } = useLanguage();
  const { data, error, online, loginRequired, refresh } = useLive(
    async () => readJson<SheetData>(await lineFetch(endpoint)),
  );
  if (loginRequired) return <LineLoginNotice />;
  return <main className="costume-shell mx-auto max-w-2xl space-y-5 px-5 pb-12">
    <Link className="inline-flex min-h-11 items-center text-haze" href="/judge">
      {t("กลับหน้ากรรมการ", "Back to judging", "အကဲဖြတ်စာမျက်နှာသို့")}
    </Link>
    <Title>{t("ตัดสินขวัญใจงานวัด", "Fair Favorite judging", "ပွဲတော်အကြိုက်ဆုံး အကဲဖြတ်ခြင်း")}</Title>
    <Offline online={online} />
    {error ? <Notice tone="error">{error}</Notice> : data ? <ScoreSheet data={data} refresh={refresh} /> : <Loading />}
  </main>;
}

function ScoreSheet({ data, refresh }: { data: SheetData; refresh: () => Promise<void> }) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [login, setLogin] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [profile, setProfile] = useState<SheetData["contestants"][number] | null>(null);
  const profileDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (profile && !profileDialog.current?.open) profileDialog.current?.showModal();
    else if (!profile && profileDialog.current?.open) profileDialog.current.close();
  }, [profile]);
  const stored = Object.fromEntries(data.sheet.map(({contestant_id, criterion_id, value}) => [
    contestant_id + "/" + criterion_id, String(value),
  ]));
  const values = { ...stored, ...draft };
  const complete = (person: SheetData["contestants"][number]) => data.criteria.length > 0 &&
    data.criteria.every(criterion => {
      const raw = values[person.id + "/" + criterion.id];
      return raw !== undefined && raw.trim() !== "" && Number.isInteger(Number(raw)) &&
        Number(raw) >= 0 && Number(raw) <= criterion.max_score;
    });
  const completedCount = data.contestants.filter(complete).length;
  const ready = data.contestants.length > 0 && completedCount === data.contestants.length;
  const locked = data.submitted || sent || data.phase !== "final";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy || locked) return;
    if (!window.confirm(t("ยืนยันส่งคะแนนรอบตัดสิน?", "Submit your final scores?", "နောက်ဆုံးအမှတ်များ ပေးပို့မည်လား။"))) return;
    setBusy(true);
    setError("");
    try {
      await postJson(endpoint, { submit: true, values: Object.fromEntries(data.contestants.map(person => [
        person.id, Object.fromEntries(data.criteria.map(criterion => [
          criterion.id, Number(values[person.id + "/" + criterion.id]),
        ])),
      ])) }, true);
      setSent(true);
      await refresh();
    } catch (cause) {
      if (cause instanceof LineLoginRequired) setLogin(true);
      else setError(cause instanceof Error ? cause.message : t("ส่งคะแนนไม่สำเร็จ", "Could not submit scores", "အမှတ်ပေးပို့၍ မရပါ။"));
    } finally {
      setBusy(false);
    }
  }

  if (login) return <LineLoginNotice />;
  if (!data.contestants.length) return <Notice>
    {t("รอผู้จัดเปิดรอบตัดสิน", "Waiting for the final to open", "နောက်ဆုံးအဆင့် စတင်ရန် စောင့်နေပါသည်။")}
  </Notice>;

  return <>
  <form className="space-y-5" onSubmit={submit}>
    <p className="text-haze">{t("ให้คะแนนผู้เข้ารอบตามเกณฑ์ แล้วตรวจสอบก่อนส่ง", "Score each finalist against the criteria and review before submitting.", "ဆန်ကာတင်များကို သတ်မှတ်ချက်အလိုက် အမှတ်ပေးပြီး မပို့မီ စစ်ဆေးပါ။")}</p>
    <p role="status" className="text-sm text-haze">
      {t("ให้คะแนนครบ", "Completed", "အမှတ်ပေးပြီး")} {completedCount}/{data.contestants.length}
    </p>
    {data.contestants.map(person => <section className="costume-glass space-y-3 p-4" key={person.id}>
      <div className="flex flex-wrap items-center gap-3">
        <Photo src={person.photo_url} name={person.real_name} size={72} className="rounded-3xl" />
        <div className="min-w-0 flex-1 break-words">
          <h2 className="font-semibold">{person.bib} · {person.nickname || person.real_name}</h2>
          <p>{person.real_name}</p><p className="text-sm text-haze">{person.department}</p>
          {complete(person) && <p className="mt-1 text-sm text-mint">{t("ให้คะแนนครบแล้ว", "Scored", "အမှတ်ပေးပြီး")}</p>}
        </div>
        <Button type="button" size="sm" onClick={() => setProfile(person)}>
          {t("ดูโปรไฟล์", "View profile", "ကိုယ်ရေးအချက်အလက်ကြည့်ရန်")}
        </Button>
      </div>
      <fieldset className="space-y-3" disabled={locked || busy}>
      {data.criteria.map(criterion => {
        const key = person.id + "/" + criterion.id;
        return <Field key={key} label={criterion.name + " (0–" + criterion.max_score + ")"} hint={criterion.description}>
          <Input type="number" inputMode="numeric" min={0} max={criterion.max_score} step={1} required
            value={values[key] ?? ""} onChange={event => {
              const value = event.target.value;
              setDraft(previous => ({ ...previous, [key]: value }));
            }} />
        </Field>;
      })}
      </fieldset>
    </section>)}
    {error && <Notice tone="error">{error}</Notice>}
    {(sent || data.submitted) ? <Notice tone="ok">{t("ส่งคะแนนแล้ว", "Scores submitted", "အမှတ်များ ပေးပို့ပြီးပါပြီ။")}</Notice> :
      !locked && <Button type="submit" tone="primary" busy={busy} disabled={!ready} className="min-h-11 w-full">
        {t("ส่งคะแนนรอบตัดสิน", "Submit final scores", "နောက်ဆုံးအမှတ်များ ပေးပို့ရန်")}
      </Button>}
  </form>
  <dialog
    ref={profileDialog}
    aria-label={profile ? t("โปรไฟล์ผู้เข้าประกวด", "Contestant profile", "ပြိုင်ပွဲဝင် ကိုယ်ရေးအချက်အလက်") : undefined}
    onClose={() => setProfile(null)}
    onClick={event => { if (event.target === profileDialog.current) profileDialog.current?.close(); }}
    className="m-auto max-h-[min(92dvh,54rem)] w-[min(92vw,42rem)] max-w-none overflow-y-auto rounded-[2rem] border border-white/15 bg-night p-0 text-cream shadow-[0_28px_90px_rgb(0_0_0/0.65)] backdrop:bg-black/75"
  >
    {profile && <div>
      <div className="relative grid min-h-64 max-h-[68dvh] place-items-center overflow-hidden bg-night-2">
        {profile.photo_url ? <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={profile.photo_url} alt={profile.real_name} className="max-h-[68dvh] w-full object-contain" />
        </> : <Photo src={null} name={profile.real_name} size={144} />}
        <Button type="button" size="sm" className="absolute right-3 top-3 bg-night/85 text-cream" onClick={() => profileDialog.current?.close()}>
          {t("ปิด", "Close", "ပိတ်ရန်")}
        </Button>
      </div>
      <div className="space-y-1 p-5 sm:p-6">
        <p className="text-sm font-semibold text-amber">{t("หมายเลขผู้เข้าประกวด", "Contestant number", "ပြိုင်ပွဲဝင်နံပါတ်")} {profile.bib}</p>
        <h2 className="text-xl font-semibold">{profile.nickname || profile.real_name}</h2>
        <p className="text-haze">{profile.real_name}</p>
        <p className="text-sm text-haze">{profile.department}</p>
      </div>
    </div>}
  </dialog>
  </>;
}
