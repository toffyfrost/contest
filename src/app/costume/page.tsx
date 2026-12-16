"use client";

import Link from "next/link";
import { useState } from "react";
import { Info } from "lucide-react";
import { Button, Loading, Notice } from "@/components/ui";
import { ContestantProfileDialog, type ContestantProfile } from "@/components/contestant-profile-dialog";
import { postJson, readJson, useLive } from "@/lib/client";
import { useLanguage } from "@/lib/language";

type Contestant = ContestantProfile & { photo_url: string };

interface PublicContest {
  phase: "setup" | "voting" | "closed" | "final" | "finalized";
  contestants: Contestant[];
  votedFor: string | null;
  winner?: string | null;
}

async function readContest() {
  return readJson<PublicContest>(await fetch("/api/costume", { cache: "no-store" }));
}

export default function CostumePage() {
  const { t } = useLanguage();
  const { data, error, online, refresh } = useLive(readContest, 5000);
  const [selected, setSelected] = useState<string | null>(null);
  const [profile, setProfile] = useState<ContestantProfile | null>(null);
  const [accepted, setAccepted] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const picked = data?.contestants.find(c => c.id === selected);
  const voted = data?.votedFor ?? accepted;
  const canVote = data?.phase === "voting" && !voted;
  const winner = data?.contestants.find(c => c.id === data.winner);
  async function submit() {
    if (!picked || busy || !canVote) return;
    setBusy(true);
    setFailed(false);
    try {
      await postJson("/api/costume", { contestantId: picked.id });
      setAccepted(picked.id);
    } catch {
      setFailed(true);
    } finally {
      await refresh();
      setBusy(false);
    }
  }

  return (
    <main className="costume-shell mx-auto max-w-3xl px-5 pb-24 pt-4">
      <Link href="/" className="inline-flex min-h-11 items-center text-haze hover:text-cream">{t("กลับหน้าแรก", "Home", "ပင်မစာမျက်နှာ")}</Link>
      <h1 className="mt-3 font-display text-3xl text-cream">{t("ขวัญใจงานวัด", "Temple Fair Favourite", "ဘုရားပွဲ အချစ်တော်")}</h1>
      {!data && (error || !online
        ? <div className="mt-5"><Notice tone="error">{t("โหลดกิจกรรมไม่สำเร็จ", "Could not load the contest.", "ပြိုင်ပွဲကို ဖွင့်၍မရပါ။")}</Notice><Button onClick={refresh}>{t("ลองอีกครั้ง", "Try again", "ထပ်ကြိုးစားပါ")}</Button></div>
        : <Loading />)}
      {data && <>
        <p className="my-4 text-haze" role="status">
          {data.phase === "setup" ? t("ยังไม่เปิดโหวต", "Voting has not opened yet.", "မဲပေးချိန် မစသေးပါ။")
            : data.phase === "closed" ? t("ปิดโหวตแล้ว รอยืนยันผู้เข้ารอบ", "Voting is closed. Finalists will be confirmed shortly.", "မဲပေးချိန် ပိတ်ပါပြီ။ နောက်ဆုံးအဆင့် တက်ရောက်သူများကို အတည်ပြုနေပါသည်။")
            : data.phase === "final" ? t("ปิดโหวตแล้ว กรรมการกำลังตัดสิน", "Voting is closed. Judges are scoring the finalists.", "မဲပေးချိန် ပိတ်ပါပြီ။ ဒိုင်များ အမှတ်ပေးနေပါသည်။")
            : data.phase === "finalized" ? t("ประกาศผลแล้ว", "Results are announced.", "ရလဒ် ကြေညာပြီးပါပြီ။")
            : voted ? t("บันทึกโหวตของคุณแล้ว", "Your vote is recorded.", "သင့်မဲကို မှတ်တမ်းတင်ပြီးပါပြီ။")
            : t("เลือกผู้ประกวดหนึ่งคนแล้วกดยืนยัน เบราว์เซอร์นี้โหวตได้ครั้งเดียว", "Select one contestant and confirm. This browser can vote once.", "ပြိုင်ပွဲဝင်တစ်ဦးကို ရွေးပြီး အတည်ပြုပါ။ ဤဘရောက်ဇာမှ တစ်ကြိမ် မဲပေးနိုင်ပါသည်။")}
        </p>
        {winner && <p className="costume-glass my-5 p-4 font-semibold text-amber">{t("ผู้ชนะ", "Winner", "အနိုင်ရသူ")} · {winner.bib} {winner.nickname}</p>}
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">{t("ผู้ประกวด", "Contestants", "ပြိုင်ပွဲဝင်များ")}</legend>
          {data.contestants.map(c => (
            <div key={c.id} className={`costume-glass flex min-w-0 items-center gap-2 p-3 ${selected===c.id&&canVote?"outline outline-2 outline-amber":""}`}>
              <label className="flex min-h-24 min-w-0 flex-1 cursor-pointer items-center gap-3">
                {canVote && <input type="radio" name="contestant" value={c.id} checked={selected === c.id} disabled={busy} onChange={() => setSelected(c.id)} className="size-5 shrink-0 accent-amber" />}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.photo_url} alt="" width={80} height={96} loading="lazy" className="h-24 w-20 shrink-0 rounded-2xl object-cover" />
                <span className="min-w-0 break-words">
                  <span className="block text-xl font-bold text-amber">{c.bib} · {c.nickname}</span>
                  <span className="block">{c.real_name}</span>
                  <span className="text-sm text-haze">{c.department}</span>
                  {voted === c.id && <span className="block text-sm text-mint">{t("โหวตของคุณ", "Your vote", "သင့်မဲ")}</span>}
                </span>
              </label>
              <Button type="button" size="md" className="size-11 shrink-0 p-0" aria-label={t(`ดูโปรไฟล์ ${c.nickname}`, `View ${c.nickname}'s profile`, `${c.nickname} ကိုယ်ရေးအချက်အလက်ကြည့်ရန်`)} title={t("ดูโปรไฟล์", "View profile", "ကိုယ်ရေးအချက်အလက်ကြည့်ရန်")} onClick={() => setProfile(c)}>
                <Info className="size-5" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </fieldset>
        {failed && !voted && <div className="mt-4"><Notice tone="error">{t("ยืนยันโหวตไม่สำเร็จ กรุณาตรวจสถานะแล้วลองอีกครั้ง", "Could not confirm your vote. Check the status and try again.", "မဲကို အတည်ပြု၍မရပါ။ အခြေအနေစစ်ပြီး ထပ်ကြိုးစားပါ။")}</Notice></div>}
        {canVote && <Button tone="live" disabled={!picked || !online} busy={busy} onClick={submit} className="mt-4 w-full">{t("ยืนยันโหวต", "Confirm vote", "မဲ အတည်ပြုရန်")}{picked ? " · " + picked.nickname : ""}</Button>}
      </>}
      <ContestantProfileDialog person={profile} onClose={() => setProfile(null)} />
    </main>
  );
}
