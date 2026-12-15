"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Loading, Notice, Offline, Photo } from "@/components/ui";
import { readJson, useLive } from "@/lib/client";
import { useLanguage } from "@/lib/language";

type Contestant = {id:string; bib:number; nickname:string; real_name:string; department:string; photo_url:string|null};
type Briefing = {phase:string; lineup:Contestant[]; active:string|null; last:string|null; winner:string|null; submitted:number; judgeCount:number};

export default function CostumeMcPage() {
  return <Suspense fallback={<Loading />}><CostumeMc /></Suspense>;
}

function CostumeMc() {
  const key = useSearchParams().get("k") ?? "";
  const { t } = useLanguage();
  const { data, error, online } = useLive(async () =>
    readJson<Briefing>(await fetch("/api/costume/mc?k=" + encodeURIComponent(key), {cache:"no-store"})), 1500);
  const activeIndex = data?.lineup.findIndex(c => c.id === data.active) ?? -1;
  const active = activeIndex >= 0 ? data?.lineup[activeIndex] : undefined;
  const lastIndex = data?.lineup.findIndex(c => c.id === (data.active ?? data.last)) ?? -1;
  const next = data?.phase === "final" ? data.lineup[lastIndex + 1] : undefined;
  const winner = data?.lineup.find(c => c.id === data.winner);
  return <main className="costume-shell mx-auto max-w-5xl space-y-5 px-5 pb-12 pt-4">
    <Link className="inline-flex min-h-11 items-center text-haze" href={"/mc?k=" + encodeURIComponent(key)}>
      {t("หน้าพิธีกรชิงช้าสวรรค์", "Ferris Wheel MC", "ချားရဟတ်ပွဲ အစီအစဉ်မှူး")}
    </Link>
    <h1 className="font-display text-3xl">{t("พิธีกรขวัญใจงานวัด","Temple Fair Favourite MC","ဘုရားပွဲ အချစ်တော် အစီအစဉ်မှူး")}</h1>
    <Offline online={online} />
    {error ? <Notice tone="error">{error}</Notice> : !data ? <Loading /> : <>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="costume-glass p-5">
          <h2 className="mb-3 text-xl font-semibold text-amber">{winner ? t("ผู้ชนะ","Winner","အနိုင်ရသူ") : t("บนเวที","On stage","စင်ပေါ်တွင်")}</h2>
          {winner || active ? <ContestantDetails contestant={(winner ?? active)!} /> :
            <p className="text-haze">{t("ยังไม่มีผู้ประกวดบนเวที","Waiting for a contestant","ပြိုင်ပွဲဝင် စောင့်နေပါသည်။")}</p>}
        </section>
        <section className="costume-glass p-5">
          <h2 className="mb-3 text-xl font-semibold">{t("คิวถัดไป","Up next","နောက်အစီအစဉ်")}</h2>
          {next ? <ContestantDetails contestant={next} /> : <p className="text-haze">{t("ยังไม่มีคิวถัดไป","No contestant queued","နောက်အစီအစဉ် မရှိသေးပါ။")}</p>}
        </section>
      </div>
      <section className="costume-glass space-y-4 p-5">
        <h2 className="text-lg font-semibold">{t("ผู้เข้ารอบ","Finalists","နောက်ဆုံးအဆင့် တက်ရောက်သူများ")}</h2>
        <p className="text-haze" role="status">{t("กรรมการส่งคะแนนแล้ว","Judges submitted","ဒိုင်များ အမှတ်ပို့ပြီး")} {data.submitted}/{data.judgeCount}</p>
        <ol className="space-y-2">
          {data.lineup.map(person => <li key={person.id} aria-current={person.id === data.active ? "step" : undefined}
            className="flex items-baseline gap-3 rounded-2xl bg-night-2/70 p-3 aria-[current=step]:text-amber">
            <span className="min-w-8 text-xl font-bold tabular-nums">{person.bib}</span>
            <span className="min-w-0 break-words">{person.nickname} · {person.real_name}</span>
          </li>)}
        </ol>
      </section>
    </>}
  </main>;
}

function ContestantDetails({contestant:c}:{contestant:Contestant}) {
  return <div className="flex items-center gap-4">
    <Photo src={c.photo_url} name={c.nickname} size={72} className="shrink-0 rounded-2xl" />
    <div className="min-w-0 break-words">
      <div className="text-2xl font-bold">{c.bib} · {c.nickname}</div>
      <div>{c.real_name}</div>
      <div className="text-sm text-haze">{c.department}</div>
    </div>
  </div>;
}
