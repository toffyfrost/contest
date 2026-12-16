"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Field, Input, Loading, Notice, Photo, PhotoPicker, Title } from "@/components/ui";
import { postJson, readJson, uploadPhoto, useLive } from "@/lib/client";
import { useLanguage } from "@/lib/language";
import { ArrowDown, ArrowUp, ExternalLink, Plus, QrCode, Trash2 } from "lucide-react";
import { FerrisWheel, type WheelSeat } from "@/components/wheel";

type Contestant = {id: string; real_name: string; nickname: string; bib: number; department: string; photo_url: string | null};
type Criterion = {id?: string; name: string; sort: number; max_score: number};
type Data = {
  mcUrl?: string;
  contest: { phase: string; current_finalist_id?: string | null; decision?: { winner_id?: string; reason?: string } };
  contestants: Contestant[];
  criteria: Criterion[];
  judges: { id: string; name: string; selected?: boolean; bound?: boolean }[];
  votes: {contestant_id: string; count: number}[];
  finalists: {contestant_id: string}[];
  sheets: {contestant_id: string; judge_id: string}[];
};
type Act = (body: Record<string, unknown>) => Promise<boolean>;
const blank = { id: "", real_name: "", nickname: "", bib: 1, department: "", photo_url: null };

export type CostumeTab = "costume-stage" | "costume-contestants" | "costume-criteria";

export function CostumeAdminPanel({tab}:{tab:CostumeTab}) {
  const {t} = useLanguage();
  const { data, error, refresh } = useLive(async () => {
    const response = await fetch("/api/costume/admin", {cache:"no-store"});
    return response.status === 401 ? "login" : readJson<Data>(response);
  }, 5000);
  const [pending,setPending] = useState(false);
  const [message,setMessage] = useState("");
  const act: Act = async body => {
    setPending(true);
    setMessage("");
    try {
      await postJson("/api/costume/admin",body);
      await refresh();
      return true;
    } catch (err) {
      setMessage((err as Error).message);
      return false;
    } finally {
      setPending(false);
    }
  };
  return <section className="costume-shell mx-auto max-w-5xl space-y-5 rounded-[2rem] py-2">
    <Title className="text-[clamp(1.45rem,4vw,2rem)]">{t("จัดการขวัญใจงานวัด","Manage Fair Favorite","ပွဲတော်အချစ်တော် စီမံရန်")}</Title>
    {error && <Notice tone="error">{error}</Notice>}
    {message && <Notice tone="error">{message}</Notice>}
    {data === "login" ? <Link className="text-amber underline" href="/admin">{t("เข้าสู่ระบบแอดมิน","Sign in as admin","စီမံသူအဖြစ် ဝင်ရန်")}</Link>
      : data ? <Management data={data} act={act} pending={pending} tab={tab} /> : !error && <Loading />}
  </section>;
}

function Management({data,act,pending,tab}:{data:Data;act:Act;pending:boolean;tab:CostumeTab}) {
  const {t} = useLanguage();
  const [editing,setEditing] = useState<Contestant|null>(null);
  const [draw,setDraw] = useState<string[]>([]);
  const [winner,setWinner] = useState("");
  const [reason,setReason] = useState("");
  const [profile,setProfile] = useState<Contestant|null>(null);
  const profileDialog = useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    if(profile && !profileDialog.current?.open) profileDialog.current?.showModal();
    else if(!profile && profileDialog.current?.open) profileDialog.current.close();
  },[profile]);
  const {contest,contestants,criteria,judges,votes,finalists,sheets} = data;
  const setup = contest.phase === "setup";
  const voting = contest.phase === "voting";
  const final = contest.phase === "final";
  const total = (id:string) => Number(votes.find(v=>v.contestant_id===id)?.count ?? 0);
  const publicVoteCount = votes.reduce((sum,v)=>sum+Number(v.count),0);
  const judgesReady = judges.length>0 && judges.every(j=>j.bound);
  const skipPublic = () => {
    const prompt = voting
      ? t(`ข้ามรอบโหวต Public และส่งผู้ประกวดทั้ง ${contestants.length} คนเข้ารอบกรรมการเลยหรือไม่? คะแนน Public ที่มีอยู่ ${publicVoteCount} โหวตจะไม่ใช้คัดผู้เข้ารอบ และจะย้อนกลับมาเปิดโหวตไม่ได้`, `Skip public voting and send all ${contestants.length} contestants directly to judging? The ${publicVoteCount} public votes already cast will not select finalists, and voting cannot be reopened.`, `အများပြည်သူမဲပေးမှုကို ကျော်ပြီး ပြိုင်ပွဲဝင် ${contestants.length} ဦးလုံးကို ဒိုင်အကဲဖြတ်မှုသို့ ပို့မလား။ ရရှိပြီးသော အများပြည်သူမဲ ${publicVoteCount} မဲကို ဆန်ခါတင်ရွေးချယ်ရာတွင် အသုံးမပြုဘဲ မဲပေးမှုကို ပြန်ဖွင့်၍မရပါ။`)
      : t(`ข้ามการโหวต Public และส่งผู้ประกวดทั้ง ${contestants.length} คนเข้ารอบกรรมการเลยหรือไม่? เมื่อยืนยันแล้วจะย้อนกลับไปเปิดโหวตไม่ได้`, `Skip public voting and send all ${contestants.length} contestants directly to judging? This cannot be undone.`, `အများပြည်သူမဲပေးမှုကို ကျော်ပြီး ပြိုင်ပွဲဝင် ${contestants.length} ဦးလုံးကို ဒိုင်အကဲဖြတ်မှုသို့ တိုက်ရိုက်ပို့မလား။ အတည်ပြုပြီးနောက် ပြန်ဖွင့်၍မရပါ။`);
    if(confirm(prompt)) void act({action:"skipPublic"});
  };
  const sorted = [...contestants].sort((a,b)=>total(b.id)-total(a.id)||a.bib-b.bib);
  const spots = Math.min(5,sorted.length);
  const cutoff = spots ? total(sorted[spots-1].id) : 0;
  const safe = sorted.filter(c=>total(c.id)>cutoff);
  const tied = sorted.filter(c=>total(c.id)===cutoff);
  const needsDraw = tied.length > spots-safe.length;
  const finalistSet = new Set(finalists.map(x=>x.contestant_id));
  return <>
    {tab === "costume-stage" && <div className="space-y-5">
    <section className="costume-glass flex flex-wrap items-center justify-between gap-4 p-5">
      <div><h2 className="text-xl font-semibold">{t("ควบคุมเวที · ขวัญใจงานวัด","Stage control · Fair Favorite","စင်မြင့်ထိန်းချုပ်ရန် · ပွဲတော်အချစ်တော်")}</h2>
      <p className="mt-1 text-haze">{t("จัดคิว เปิดโหวต และส่งต่อผู้เข้ารอบสู่รอบกรรมการ","Manage the lineup, open voting, and move finalists into judging.","အစီအစဉ်စီမံ၊ မဲဖွင့်ပြီး ဆန်ခါတင်များကို ဒိုင်အကဲဖြတ်မှုသို့ ပို့ပါ။")}</p></div>
      <span className="rounded-full bg-night-3 px-4 py-2 text-sm font-semibold text-amber">{phaseLabel(contest.phase,t)}</span>
      <div className="flex flex-wrap gap-2">
        <Link href="/admin/costume/share" target="_blank" rel="noopener noreferrer" className="costume-glass inline-flex min-h-11 items-center gap-2 px-4 text-amber hover:bg-white/5">
          <QrCode className="size-4" aria-hidden="true" /> {t("QR และลิงก์โหวต Public","Public voting QR & link","အများပြည်သူ မဲပေးရန် QR နှင့်လင့်ခ်")}
        </Link>
        {data.mcUrl && <Link href={data.mcUrl} target="_blank" rel="noopener noreferrer" className="costume-glass inline-flex min-h-11 items-center gap-2 px-4 text-amber hover:bg-white/5">
          <ExternalLink className="size-4" aria-hidden="true" /> {t("เปิดหน้าพิธีกร","Open MC screen","အစီအစဉ်တင်ဆက်သူ စာမျက်နှာဖွင့်ရန်")}
        </Link>}
      </div>
    </section>
    <section className="costume-glass space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-semibold">{t("ภาพรวมการแข่งขัน","Competition overview","ပြိုင်ပွဲအခြေအနေ")}</h2><p className="text-sm text-haze">{contestants.length} {t("ผู้ประกวด","contestants","ပြိုင်ပွဲဝင်များ")} · {criteria.length} {t("เกณฑ์","criteria","စံနှုန်း")} · {judges.length} {t("กรรมการ","judges","ဒိုင်များ")}</p></div>
      {voting && <Notice>{t("กำลังเปิดรับโหวตจากผู้ร่วมงาน","Public voting is open","အများပြည်သူ မဲပေးနေပါသည်")}</Notice>}
      {voting&&!judgesReady&&<Notice tone="error">{t(`กรรมการที่ผูก LINE ยังไม่ครบ (${judges.filter(j=>j.bound).length}/${judges.length}) จึงยังข้ามไปเริ่มรอบกรรมการไม่ได้`, `Only ${judges.filter(j=>j.bound).length} of ${judges.length} judges have linked LINE. Link the remaining judges before skipping to judging.`, `LINE ချိတ်ထားသော ဒိုင် ${judges.filter(j=>j.bound).length}/${judges.length} ဦးသာရှိသေးသည်။ ဒိုင်အကဲဖြတ်မှုသို့ မကျော်မီ ကျန်ဒိုင်များကို LINE ချိတ်ပါ။`)}</Notice>}
      {setup && <><div className="grid gap-2 text-sm sm:grid-cols-3"><Readiness ok={contestants.length>0} label={t("ผู้ประกวด","Contestants","ပြိုင်ပွဲဝင်များ")} detail={String(contestants.length)}/><Readiness ok={criteria.length>0} label={t("เกณฑ์คะแนน","Criteria","စံနှုန်းများ")} detail={String(criteria.length)}/><Readiness ok={judges.length>0} label={t("กรรมการชุดเดียวกับชิงช้าสวรรค์","Same judges as Ferris Wheel","ချားရဟတ်နှင့် တူညီသော ဒိုင်များ")} detail={`${judges.filter(j=>j.bound).length}/${judges.length} ${t("ผูก LINE","LINE linked","LINE ချိတ်ထား")}`}/></div><p className="text-sm text-haze">{t("จัดการรายชื่อกรรมการที่แท็บ “กรรมการ” รายชื่อเดียวกันใช้กับทุกกิจกรรม และกรรมการทุกท่านต้องผูก LINE ก่อนเข้ารอบตัดสิน","Manage the panel in the shared Judges tab. The same roster applies to every activity, and every judge must link LINE before final judging.","ဒိုင်စာရင်းကို မျှဝေထားသော ဒိုင် tab တွင် စီမံပါ။ လှုပ်ရှားမှုအားလုံးတွင် စာရင်းတူညီပြီး နောက်ဆုံးအဆင့်မတိုင်မီ ဒိုင်အားလုံး LINE ချိတ်ထားရပါမည်။")}</p></>}
      {contest.phase === "closed" && <Notice>{t("ปิดโหวตแล้ว ตรวจสอบ Top 5 และยืนยันผู้เข้ารอบ","Voting is closed. Review the Top 5 and confirm finalists.","မဲပိတ်ပြီးပါပြီ။ Top 5 ကို စစ်ဆေးပြီး အတည်ပြုပါ။")}</Notice>}
      {final && <Notice>{t("รอบตัดสินกำลังดำเนินการ","Final judging is in progress","နောက်ဆုံးဒိုင်အကဲဖြတ်မှု လုပ်ဆောင်နေပါသည်")}</Notice>}
      {contest.phase === "finalized" && <Notice tone="ok">{t("รับรองผลแล้ว","Results certified","ရလဒ် အတည်ပြုပြီးပါပြီ")}</Notice>}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{sorted.slice(0,5).map((c,i)=><div className="flex items-center gap-3 rounded-2xl bg-night-2 p-3" key={c.id}><Photo src={c.photo_url} name={c.nickname} size={48}/><div className="min-w-0 flex-1"><strong className="block truncate">{c.bib} · {c.nickname}</strong><span className="text-sm text-haze">{total(c.id)} {t("โหวต","votes","မဲ")}</span></div>{i===0&&<span className="text-sm text-amber">Top</span>}</div>)}</div>
      {setup && <div className="flex flex-wrap gap-2">
        <Button tone="primary" disabled={pending || contestants.length===0 || criteria.length===0 || judges.length===0} onClick={()=>act({action:"phase",phase:"voting"})}>{t("เปิดโหวต Public","Open public voting","အများပြည်သူ မဲပေးမှုဖွင့်ရန်")}</Button>
        <Button disabled={pending || contestants.length===0 || criteria.length===0 || !judgesReady} onClick={skipPublic}>{t("ข้าม Public · ให้กรรมการตัดสินเลย","Skip public · go straight to judging","အများပြည်သူမဲကိုကျော်ပြီး ဒိုင်အကဲဖြတ်မှုစရန်")}</Button>
        {!judgesReady&&judges.length>0&&<p className="basis-full text-sm text-haze">{t("กรรมการทุกท่านต้องผูก LINE ก่อนเริ่มรอบตัดสิน","Every judge must link LINE before judging can start.","ဒိုင်အားလုံးသည် အကဲဖြတ်မှုမစမီ LINE ချိတ်ဆက်ရပါမည်။")}</p>}
      </div>}
      {voting && <div className="flex flex-wrap gap-2"><Button tone="primary" disabled={pending} onClick={()=>act({action:"phase",phase:"closed"})}>{t("ปิดโหวต","Close voting","မဲပိတ်ရန်")}</Button><Button tone="danger" disabled={pending || contestants.length===0 || criteria.length===0 || !judgesReady} onClick={skipPublic}>{t("ข้าม Public แล้วเข้ารอบกรรมการ","Skip public and start judging","အများပြည်သူမဲကိုကျော်ပြီး ဒိုင်အကဲဖြတ်မှုစရန်")}</Button>{!judgesReady&&judges.length>0&&<p className="basis-full text-sm text-haze">{t("กรรมการทุกท่านต้องผูก LINE ก่อนเริ่มรอบตัดสิน","Every judge must link LINE before judging can start.","ဒိုင်အားလုံးသည် အကဲဖြတ်မှုမစမီ LINE ချိတ်ဆက်ရပါမည်။")}</p>}</div>}
      {contest.phase === "closed" && <div className="space-y-3">
        <h3 className="font-semibold">{t("ยืนยันผู้เข้ารอบ Top 5","Confirm Top 5 finalists","Top 5 ဆန်ခါတင် အတည်ပြုရန်")}</h3>
        {needsDraw && <><p className="text-haze">{t("คะแนนเสมอที่เส้นตัด ให้บันทึกผลจับสลาก","There is a tie at the cutoff. Record the draw.","ဖြတ်မှတ်တွင် အမှတ်တူနေသည်။ မဲနှိုက်ရလဒ် မှတ်တမ်းတင်ပါ။")}</p>{tied.map(c=><label className="block" key={c.id}><input type="checkbox" checked={draw.includes(c.id)} onChange={event=>setDraw(event.target.checked?[...draw,c.id]:draw.filter(id=>id!==c.id))}/> {c.bib} · {c.nickname}</label>)}<Field label={t("ผลจับสลาก","Draw record","မဲနှိုက်မှတ်တမ်း")}><Input value={reason} onChange={event=>setReason(event.target.value)}/></Field></>}
        <Button tone="primary" disabled={pending || (needsDraw && (draw.length!==spots-safe.length || !reason.trim()))} onClick={()=>act({action:"finalists",contestant_ids:needsDraw?[...safe.map(c=>c.id),...draw]:sorted.slice(0,spots).map(c=>c.id),reason:needsDraw?reason:""})}>{t("เปิดรอบกรรมการ","Start judging","ဒိုင်အကဲဖြတ်မှု စတင်ရန်")}</Button>
      </div>}
      {final && <div className="space-y-3"><h3 className="font-semibold">{t("ผู้เข้ารอบและสถานะคะแนน","Finalists and score status","ဆန်ခါတင်နှင့် အမှတ်အခြေအနေ")}</h3><ul className="divide-y divide-line">{sorted.filter(c=>finalistSet.has(c.id)).map(c=><li className="flex flex-wrap items-center gap-3 py-3" key={c.id}><Photo src={c.photo_url} name={c.nickname} size={42}/><span className="flex-1">{c.bib} · {c.nickname}</span>{contest.current_finalist_id===c.id&&<span className="text-mint">{t("บนเวที","On stage","စင်မြင့်ပေါ်")}</span>}<Button size="sm" disabled={pending} onClick={()=>act({action:"stageFinalist",id:contest.current_finalist_id===c.id?null:c.id})}>{contest.current_finalist_id===c.id?t("นำลงเวที","Clear stage","စင်မြင့်မှ ဖယ်ရန်"):t("ขึ้นเวที","Put on stage","စင်မြင့်ပေါ်တင်ရန်")}</Button></li>)}</ul><p className="text-sm text-haze">{t("ส่งคะแนนแล้ว","Submitted scorecards","အမှတ်ပေးပို့ပြီး")} · {sheets.length}/{judges.filter(j=>j.selected).length}</p></div>}
    </section>
    {final && <section className="costume-glass space-y-3 p-4"><h2 className="font-semibold">{t("รับรองผลกรรมการ","Certify judging results","ဒိုင်ရလဒ် အတည်ပြုရန်")}</h2><Button tone="primary" disabled={pending} onClick={()=>act({action:"finalize"})}>{t("รับรองผล","Certify results","ရလဒ် အတည်ပြုရန်")}</Button><details className="space-y-3"><summary>{t("บันทึกคำชี้ขาดเมื่อยังเสมอ","Record the judges’ decision if tied","အမှတ်တူပါက ဒိုင်ဆုံးဖြတ်ချက် မှတ်တမ်းတင်ရန်")}</summary><Field label={t("ผู้ชนะ","Winner","အနိုင်ရသူ")}><select className="w-full bg-night-2 p-2" value={winner} onChange={e=>setWinner(e.target.value)}><option value="">—</option>{contestants.filter(c=>finalistSet.has(c.id)).map(c=><option key={c.id} value={c.id}>{c.bib} · {c.nickname}</option>)}</select></Field><Field label={t("เหตุผล","Reason","အကြောင်းပြချက်")}><Input value={reason} onChange={e=>setReason(e.target.value)}/></Field><Button disabled={pending || !winner || !reason.trim()} onClick={()=>act({action:"decision",winner_id:winner,reason})}>{t("บันทึกคำชี้ขาด","Save decision","ဆုံးဖြတ်ချက် သိမ်းရန်")}</Button></details></section>}
    </div>}
    {tab === "costume-contestants" && <section className="costume-glass space-y-4 p-4">
      <h2 className="font-semibold">{t("ผู้ประกวด","Contestants","ပြိုင်ပွဲဝင်များ")}</h2>
      {setup && <Button onClick={()=>setEditing({...blank,bib:Math.max(0,...contestants.map(c=>c.bib))+1})}>{t("เพิ่มผู้ประกวด","Add contestant","ပြိုင်ပွဲဝင် ထည့်ရန်")}</Button>}
      {editing && setup && <ContestantForm key={editing.id} draft={editing} act={act} pending={pending} onClose={()=>setEditing(null)} />}
      <ul className="divide-y divide-line">{sorted.map(c=><li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
        <Photo src={c.photo_url} name={c.nickname} size={56} className="rounded-2xl"/><div className="min-w-0 flex-1"><strong>{c.bib} · {c.nickname}</strong><div className="break-words text-sm text-haze">{c.real_name} · {c.department}</div></div>
        <span className="tabular-nums text-haze">{total(c.id)} {t("โหวต","votes","မဲ")}</span>
        <Button size="sm" aria-label={t(`ดูโปรไฟล์ ${c.nickname}`,`View ${c.nickname}'s profile`,`${c.nickname} ကိုယ်ရေးအချက်အလက်ကြည့်ရန်`)} title={t("ดูโปรไฟล์","View profile","ကိုယ်ရေးအချက်အလက်ကြည့်ရန်")} onClick={()=>setProfile(c)}>i</Button>
        {finalistSet.has(c.id) && <span className="text-mint">{t("เข้ารอบ","Finalist","ဆန်ခါတင်")}</span>}
        {final && finalistSet.has(c.id) && <Button size="sm" disabled={pending} onClick={()=>act({action:"stageFinalist",id:contest.current_finalist_id===c.id?null:c.id})}>{contest.current_finalist_id===c.id?t("นำลงเวที","Clear stage","စင်မြင့်မှ ဖယ်ရန်"):t("ขึ้นเวที","Put on stage","စင်မြင့်ပေါ်တင်ရန်")}</Button>}
        {setup && <>
          <Button size="sm" onClick={()=>setEditing(c)}>{t("แก้ไข","Edit","ပြင်ရန်")}</Button>
          <Button size="sm" tone="danger" disabled={pending} onClick={()=>{
            if (confirm(t("ลบผู้ประกวดรายนี้หรือไม่","Remove this contestant?","ဤပြိုင်ပွဲဝင်ကို ဖယ်ရှားမလား"))) void act({action:"deleteContestant",id:c.id});
          }}>{t("ลบ","Remove","ဖယ်ရှားရန်")}</Button>
        </>}
      </li>)}</ul>
    </section>}
    {tab === "costume-criteria" && <Setup key={JSON.stringify(criteria)} data={data} act={act} pending={pending} />}
    <dialog
      ref={profileDialog}
      aria-label={profile ? t("โปรไฟล์ผู้เข้าประกวด","Contestant profile","ပြိုင်ပွဲဝင် ကိုယ်ရေးအချက်အလက်") : undefined}
      onClose={()=>setProfile(null)}
      onClick={event=>{if(event.target===profileDialog.current) profileDialog.current?.close();}}
      className="m-auto max-h-[min(92dvh,54rem)] w-[min(92vw,42rem)] max-w-none overflow-y-auto rounded-[2rem] border border-white/15 bg-night p-0 text-cream shadow-[0_28px_90px_rgb(0_0_0/0.65)] backdrop:bg-black/75"
    >
      {profile&&<div>
        <div className="relative grid min-h-64 max-h-[68dvh] place-items-center overflow-hidden bg-night-2">
          {profile.photo_url&&<>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={profile.photo_url} alt={profile.nickname} className="max-h-[68dvh] w-full object-contain"/>
          </>}
          <Button type="button" size="sm" className="absolute right-3 top-3 bg-night/85 text-cream" onClick={()=>profileDialog.current?.close()}>{t("ปิด","Close","ပိတ်ရန်")}</Button>
        </div>
        <div className="space-y-1 p-5 sm:p-6"><p className="text-sm font-semibold text-amber">{t("หมายเลขผู้เข้าประกวด","Contestant number","ပြိုင်ပွဲဝင်နံပါတ်")} {profile.bib}</p><h2 className="text-xl font-semibold">{profile.nickname}</h2><p className="text-haze">{profile.real_name}</p><p className="text-sm text-haze">{profile.department}</p></div>
      </div>}
    </dialog>
  </>;
}

function phaseLabel(phase:string,t:(th:string,en:string,my:string)=>string){return ({setup:t("เตรียมการ","Setup","ပြင်ဆင်ရန်"),voting:t("กำลังโหวต","Voting","မဲပေးနေသည်"),closed:t("ปิดโหวต","Voting closed","မဲပိတ်ထားသည်"),final:t("รอบตัดสิน","Final judging","နောက်ဆုံးအဆင့်"),finalized:t("รับรองผล","Certified","အတည်ပြုပြီး")}[phase]??phase)}
function Readiness({ok,label,detail}:{ok:boolean;label:string;detail:string}){return <div className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 ${ok?"bg-mint/10 text-mint":"bg-ember/10 text-[#ffb3a8]"}`}><span>{label}</span><strong>{ok?"✓":"!"} {detail}</strong></div>}
function ContestantForm({draft,act,pending,onClose}:{draft:Contestant;act:Act;pending:boolean;onClose:()=>void}) {
  const {t} = useLanguage();
  const [value,setValue] = useState(draft);
  const [uploading,setUploading] = useState(false);
  return <form className="space-y-3" onSubmit={async e=>{
    e.preventDefault();
    const contestant = {...value, id:value.id || undefined};
    if (await act({action:"contestant",contestant})) onClose();
  }}>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label={t("ชื่อจริง","Full name","အမည်အပြည့်အစုံ")}><Input required value={value.real_name} onChange={e=>setValue({...value,real_name:e.target.value})}/></Field>
      <Field label={t("ชื่อเล่น","Nickname","အမည်ပြောင်")}><Input required value={value.nickname} onChange={e=>setValue({...value,nickname:e.target.value})}/></Field>
      <Field label={t("หมายเลข","Contestant number","ပြိုင်ပွဲဝင်နံပါတ်")}><Input required type="number" min={1} value={value.bib} onChange={e=>setValue({...value,bib:Number(e.target.value)})}/></Field>
      <Field label={t("แผนก / ฝ่าย","Department","ဌာန")}><Input required value={value.department} onChange={e=>setValue({...value,department:e.target.value})}/></Field>
    </div>
    <PhotoPicker value={value.photo_url} name={value.nickname} label={t("แนบรูปผู้ประกวด","Attach contestant photo","ပြိုင်ပွဲဝင်ဓာတ်ပုံ ထည့်ရန်")} onPick={async file=>{
      setUploading(true);
      try {const photo_url=await uploadPhoto(file,{folder:"costume"});setValue(previous=>({...previous,photo_url}));}
      finally {setUploading(false);}
    }}/>
    <div className="flex flex-wrap gap-2">
      <Button type="submit" tone="primary" disabled={pending || uploading || !value.photo_url}>{t("บันทึก","Save","သိမ်းရန်")}</Button>
      <Button type="button" onClick={onClose}>{t("ยกเลิก","Cancel","မလုပ်တော့ပါ")}</Button>
    </div>
  </form>;
}

function Setup({data,act,pending}:{data:Data;act:Act;pending:boolean}) {
  const {t} = useLanguage();
  const [criteria,setCriteria] = useState(data.criteria);
  const [saving,setSaving] = useState(false);
  const total = criteria.reduce((sum,criterion)=>sum+(Number(criterion.max_score)||0),0);
  const dirty = JSON.stringify(criteria) !== JSON.stringify(data.criteria);
  const sample = [
    {id:data.criteria[0]?.id,name:t("ความสอดคล้องกับธีม","Theme fit","အပြင်အဆင်နှင့် ကိုက်ညီမှု"),max_score:35,sort:1},
    {id:data.criteria[1]?.id,name:t("ความคิดสร้างสรรค์","Creativity","တီထွင်ဖန်တီးမှု"),max_score:25,sort:2},
    {id:data.criteria[2]?.id,name:t("การแต่งกายและรายละเอียด","Styling and detail","ဝတ်စားဆင်ယင်မှုနှင့် အသေးစိတ်"),max_score:25,sort:3},
    {id:data.criteria[3]?.id,name:t("การนำเสนอบนเวที","Stage presentation","စင်မြင့်တင်ဆက်မှု"),max_score:15,sort:4},
  ];
  const wheelSeats: WheelSeat[] = criteria.slice(0,8).map((criterion,index)=>({
    id:criterion.id??`criterion-${index}`,
    label:String(Number(criterion.max_score)||0),
    state:index===0?"live":"waiting",
  }));
  return <div className="mx-auto max-w-3xl">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-2xl text-amber">{t("หัวข้อการให้คะแนน","Scoring criteria","အမှတ်ပေးစံနှုန်းများ")}</h2>
        <p className={total===100?"text-mint":"text-amber"}>{t("คะแนนเต็มรวม","Total possible points","စုစုပေါင်း အမှတ်ပြည့်")} {total}{total!==100&&` ${t("(ปกติ 100)","(usually 100)","(ပုံမှန် 100)")}`}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={()=>setCriteria(sample)} disabled={pending||saving}><span>{t("ใช้เกณฑ์ตัวอย่าง 100 คะแนน","Use 100-point sample","နမူနာ ၁၀၀ မှတ်စံနှုန်း")}</span></Button>
        <Button onClick={()=>setCriteria(items=>[...items,{name:"",max_score:10,sort:items.length+1}])} disabled={pending||saving||criteria.length>=20}>
          <Plus className="size-4"/> {t("เพิ่มหัวข้อ","Add criterion","စံနှုန်းထည့်ရန်")}
        </Button>
      </div>
    </div>

    <section className="costume-glass mt-5 flex flex-col items-center gap-3 p-4 text-center sm:flex-row sm:text-left">
      <FerrisWheel seats={wheelSeats} size={176} ariaLabel={t("วงล้อคะแนนเต็มของแต่ละหัวข้อ","Maximum points for each criterion","စံနှုန်းတစ်ခုစီ၏ အမှတ်ပြည့်များ")}/>
      <div className="space-y-1">
        <h3 className="font-semibold text-cream">{t("ทุกหัวข้อร่วมกันเป็นคะแนนตัดสิน","Every criterion contributes to the final score","စံနှုန်းအားလုံးသည် နောက်ဆုံးအမှတ်တွင် ပါဝင်သည်")}</h3>
        <p className="text-sm text-haze">{t("ลำดับหัวข้อใช้เป็นเกณฑ์ตัดสินเมื่อคะแนนรวมเสมอกัน · วงล้อแสดงคะแนนเต็มของ 8 หัวข้อแรก","Criterion order breaks ties. The wheel shows maximum points for the first 8 criteria.","စုစုပေါင်းအမှတ်တူပါက စံနှုန်းအစဉ်လိုက်ဖြင့် ဆုံးဖြတ်သည်။ ဘီးတွင် ပထမ ၈ ခု၏ အမှတ်ပြည့်ကို ပြထားသည်။")}</p>
      </div>
    </section>

    <form className="mt-4" onSubmit={async e=>{
      e.preventDefault();setSaving(true);
      try {await act({action:"criteria",criteria:criteria.map((c,i)=>({...c,sort:i+1}))});}
      finally {setSaving(false);}
    }}>
      <ol className="space-y-3">
        {criteria.map((criterion,index)=><li key={criterion.id??`new-${index}`} className="rounded-2xl bg-night-2 p-4 ring-1 ring-line/80">
          <div className="flex gap-3">
            <div className="flex flex-col items-center gap-1">
              <span className="font-display text-xl text-amber tabular-nums">{index+1}</span>
              <button type="button" className="grid size-8 place-items-center rounded-lg text-haze hover:bg-night-3 focus-visible:outline-2 focus-visible:outline-amber disabled:opacity-25" disabled={pending||saving||index===0} onClick={()=>setCriteria(items=>{const next=[...items];[next[index-1],next[index]]=[next[index],next[index-1]];return next;})} aria-label={t("เลื่อนขึ้น","Move up","အပေါ်ရွှေ့ရန်")}><ArrowUp className="size-4"/></button>
              <button type="button" className="grid size-8 place-items-center rounded-lg text-haze hover:bg-night-3 focus-visible:outline-2 focus-visible:outline-amber disabled:opacity-25" disabled={pending||saving||index===criteria.length-1} onClick={()=>setCriteria(items=>{const next=[...items];[next[index+1],next[index]]=[next[index],next[index+1]];return next;})} aria-label={t("เลื่อนลง","Move down","အောက်ရွှေ့ရန်")}><ArrowDown className="size-4"/></button>
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
                <Field label={t(index===0?"เกณฑ์แรกสำหรับตัดสินคะแนนเสมอ":"ชื่อหัวข้อ","Criterion name","စံနှုန်းအမည်")}><Input required disabled={pending||saving} maxLength={120} value={criterion.name} onChange={e=>setCriteria(items=>items.map((item,i)=>i===index?{...item,name:e.target.value}:item))}/></Field>
                <Field label={t("คะแนนเต็ม","Maximum points","အမှတ်ပြည့်")}><Input required disabled={pending||saving} min={1} max={1000} type="number" inputMode="numeric" value={criterion.max_score} className="tabular-nums" onChange={e=>setCriteria(items=>items.map((item,i)=>i===index?{...item,max_score:Number(e.target.value)}:item))}/></Field>
              </div>
              <Button type="button" size="sm" tone="danger" disabled={pending||saving||criteria.length<=1} onClick={()=>setCriteria(items=>items.filter((_,i)=>i!==index))}><Trash2 className="size-4"/> {t("ลบหัวข้อ","Delete criterion","စံနှုန်းဖျက်ရန်")}</Button>
            </div>
          </div>
        </li>)}
      </ol>
      {dirty&&<div className="sticky bottom-3 z-10 mt-5 flex justify-end gap-2 rounded-2xl border border-white/10 bg-night/95 p-3 shadow-[0_8px_24px_rgb(0_0_0/0.32)] backdrop-blur-md">
        <Button type="button" disabled={pending||saving} onClick={()=>setCriteria(data.criteria)}>{t("ยกเลิก","Cancel","မလုပ်တော့ပါ")}</Button>
        <Button type="submit" tone="primary" busy={saving} disabled={pending||!criteria.length||criteria.length>20||criteria.some(c=>!c.name.trim()||Number(c.max_score)<1)}>{t("บันทึกเกณฑ์","Save criteria","စံနှုန်းများ သိမ်းရန်")}</Button>
      </div>}
    </form>
  </div>;
}
