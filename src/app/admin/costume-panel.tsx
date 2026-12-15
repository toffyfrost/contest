"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button, Field, Input, Loading, Notice, Photo, PhotoPicker, Title } from "@/components/ui";
import { postJson, readJson, uploadPhoto, useLive } from "@/lib/client";
import { useLanguage } from "@/lib/language";

type Contestant = {id: string; real_name: string; nickname: string; bib: number; department: string; photo_url: string | null};
type Criterion = {id?: string; name: string; sort: number; max_score: number};
type Data = {
  mcUrl?: string;
  contest: { phase: string; judge_ids?: string[]; current_finalist_id?: string | null; decision?: { winner_id?: string; reason?: string } };
  contestants: Contestant[];
  criteria: Criterion[];
  judges: { id: string; name: string; selected?: boolean; bound?: boolean }[];
  votes: {contestant_id: string; count: number}[];
  finalists: {contestant_id: string}[];
  sheets: {contestant_id: string; judge_id: string}[];
};
type Act = (body: Record<string, unknown>) => Promise<boolean>;
const blank = { id: "", real_name: "", nickname: "", bib: 1, department: "", photo_url: null };

export type CostumeTab = "costume-stage" | "costume-contestants" | "costume-judges" | "costume-criteria";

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
      {data.mcUrl && <Link href={data.mcUrl} className="costume-glass inline-flex min-h-11 items-center px-4 text-amber">{t("เปิดหน้าพิธีกร","Open MC screen","အစီအစဉ်တင်ဆက်သူ စာမျက်နှာဖွင့်ရန်")}</Link>}
    </section>
    <section className="costume-glass space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-semibold">{t("ภาพรวมการแข่งขัน","Competition overview","ပြိုင်ပွဲအခြေအနေ")}</h2><p className="text-sm text-haze">{contestants.length} {t("ผู้ประกวด","contestants","ပြိုင်ပွဲဝင်များ")} · {criteria.length} {t("เกณฑ์","criteria","စံနှုန်း")} · {judges.filter(j=>j.selected).length} {t("กรรมการ","judges","ဒိုင်များ")}</p></div>
      {voting && <Notice>{t("กำลังเปิดรับโหวตจากผู้ร่วมงาน","Public voting is open","အများပြည်သူ မဲပေးနေပါသည်")}</Notice>}
      {setup && <div className="grid gap-2 text-sm sm:grid-cols-3"><Readiness ok={contestants.length>0} label={t("ผู้ประกวด","Contestants","ပြိုင်ပွဲဝင်များ")} detail={String(contestants.length)}/><Readiness ok={criteria.length>0} label={t("เกณฑ์คะแนน","Criteria","စံနှုန်းများ")} detail={String(criteria.length)}/><Readiness ok={judges.some(j=>j.selected)} label={t("กรรมการที่ผูก LINE","LINE-linked judges","LINE ချိတ်ထားသော ဒိုင်များ")} detail={String(judges.filter(j=>j.selected).length)}/></div>}
      {contest.phase === "closed" && <Notice>{t("ปิดโหวตแล้ว ตรวจสอบ Top 5 และยืนยันผู้เข้ารอบ","Voting is closed. Review the Top 5 and confirm finalists.","မဲပိတ်ပြီးပါပြီ။ Top 5 ကို စစ်ဆေးပြီး အတည်ပြုပါ။")}</Notice>}
      {final && <Notice>{t("รอบตัดสินกำลังดำเนินการ","Final judging is in progress","နောက်ဆုံးဒိုင်အကဲဖြတ်မှု လုပ်ဆောင်နေပါသည်")}</Notice>}
      {contest.phase === "finalized" && <Notice tone="ok">{t("รับรองผลแล้ว","Results certified","ရလဒ် အတည်ပြုပြီးပါပြီ")}</Notice>}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{sorted.slice(0,5).map((c,i)=><div className="flex items-center gap-3 rounded-2xl bg-night-2 p-3" key={c.id}><Photo src={c.photo_url} name={c.nickname} size={48}/><div className="min-w-0 flex-1"><strong className="block truncate">{c.bib} · {c.nickname}</strong><span className="text-sm text-haze">{total(c.id)} {t("โหวต","votes","မဲ")}</span></div>{i===0&&<span className="text-sm text-amber">Top</span>}</div>)}</div>
      {setup && <Button tone="primary" disabled={pending || contestants.length===0 || criteria.length===0 || judges.filter(j=>j.selected).length===0} onClick={()=>act({action:"phase",phase:"voting"})}>{t("เปิดโหวต","Open voting","မဲဖွင့်ရန်")}</Button>}
      {voting && <Button tone="primary" disabled={pending} onClick={()=>act({action:"phase",phase:"closed"})}>{t("ปิดโหวต","Close voting","မဲပိတ်ရန်")}</Button>}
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
    {tab === "costume-criteria" && <Setup key={JSON.stringify([criteria,judges,contest.judge_ids])} data={data} act={act} pending={pending} mode="criteria" />}
    {tab === "costume-judges" && <Setup key={JSON.stringify([criteria,judges,contest.judge_ids])} data={data} act={act} pending={pending} mode="judges" />}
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

function Setup({data,act,pending,mode}:{data:Data;act:Act;pending:boolean;mode:"criteria"|"judges"}) {
  const {t} = useLanguage();
  const [criteria,setCriteria] = useState(data.criteria);
  const [judges,setJudges] = useState(data.contest.judge_ids ?? data.judges.filter(j=>j.selected).map(j=>j.id));
  const sample = [
    {id:data.criteria[0]?.id,name:t("ความสอดคล้องกับธีม","Theme fit","အပြင်အဆင်နှင့် ကိုက်ညီမှု"),max_score:35,sort:1},
    {id:data.criteria[1]?.id,name:t("ความคิดสร้างสรรค์","Creativity","တီထွင်ဖန်တီးမှု"),max_score:25,sort:2},
    {id:data.criteria[2]?.id,name:t("การแต่งกายและรายละเอียด","Styling and detail","ဝတ်စားဆင်ယင်မှုနှင့် အသေးစိတ်"),max_score:25,sort:3},
    {id:data.criteria[3]?.id,name:t("การนำเสนอบนเวที","Stage presentation","စင်မြင့်တင်ဆက်မှု"),max_score:15,sort:4},
  ];
  return <section className="grid gap-4 sm:grid-cols-2">
    {mode === "criteria" && <>
    <form className="costume-glass p-4 space-y-3" onSubmit={e=>{e.preventDefault();void act({action:"criteria",criteria:criteria.map((c,i)=>({...c,sort:i+1}))});}}>
      <h2 className="font-semibold">{t("เกณฑ์ตัดสิน","Judging criteria","အကဲဖြတ်စံနှုန်းများ")}</h2>
      <Button type="button" onClick={()=>setCriteria(sample)}>{t("ใช้เกณฑ์ตัวอย่าง 100 คะแนน","Use sample criteria (100 points)","နမူနာစံနှုန်း (၁၀၀ မှတ်) အသုံးပြုရန်")}</Button>
      {criteria.map((criterion,index)=><div key={index} className="grid gap-2">
        <Field label={t(index===0?"เกณฑ์แรกสำหรับตัดสินคะแนนเสมอ":"เกณฑ์","Criterion "+(index+1),"စံနှုန်း "+(index+1))}><Input required value={criterion.name} onChange={e=>setCriteria(criteria.map((c,i)=>i===index?{...c,name:e.target.value}:c))}/></Field>
        <Field label={t("คะแนนเต็ม","Max score","အများဆုံးအမှတ်")}><Input required min={1} type="number" value={criterion.max_score} onChange={e=>setCriteria(criteria.map((c,i)=>i===index?{...c,max_score:Number(e.target.value)}:c))}/></Field>
        <Button type="button" onClick={()=>setCriteria(criteria.filter((_,i)=>i!==index))}>{t("เอาเกณฑ์ออก","Remove criterion","စံနှုန်း ဖယ်ရန်")}</Button>
      </div>)}
      <Button type="button" onClick={()=>setCriteria([...criteria,{name:"",max_score:10,sort:criteria.length+1}])}>{t("เพิ่มเกณฑ์","Add criterion","စံနှုန်း ထည့်ရန်")}</Button>
      <Button type="submit" disabled={pending || !criteria.length}>{t("บันทึกเกณฑ์","Save criteria","စံနှုန်းများ သိမ်းရန်")}</Button>
    </form>
    </>}
    {mode === "judges" && <>
    <form className="costume-glass p-4 space-y-3" onSubmit={e=>{e.preventDefault();void act({action:"judges",judge_ids:judges});}}>
      <h2 className="font-semibold">{t("เลือกกรรมการ","Select judges","ဒိုင် ရွေးရန်")}</h2>
      {data.judges.map(j=><label className="flex min-h-11 items-center gap-2" key={j.id}>
        <input type="checkbox" disabled={j.bound===false} checked={judges.includes(j.id)} onChange={e=>setJudges(e.target.checked?[...judges,j.id]:judges.filter(id=>id!==j.id))}/> {j.name}{j.bound===false && <span className="text-sm text-haze">{t("ยังไม่ผูก LINE","LINE not linked","LINE မချိတ်ရသေးပါ")}</span>}
      </label>)}
      <Button type="submit" disabled={pending || !judges.length}>{t("บันทึกกรรมการ","Save judges","ဒိုင်စာရင်း သိမ်းရန်")}</Button>
    </form>
    </>}
  </section>;
}
