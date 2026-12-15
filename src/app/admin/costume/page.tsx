"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Field, Input, Loading, Notice, PhotoPicker, Title } from "@/components/ui";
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

export default function CostumeAdmin() {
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
  return <main className="costume-shell mx-auto max-w-4xl space-y-5 px-4 py-5 sm:px-6">
    <Link href="/admin" className="text-sm text-haze underline">{t("กลับหน้าแอดมิน","Back to admin","စီမံရေးသို့ ပြန်ရန်")}</Link>
    <Title>{t("จัดการขวัญใจงานวัด","Manage Fair Favorite","ပွဲတော်အချစ်တော် စီမံရန်")}</Title>
    {error && <Notice tone="error">{error}</Notice>}
    {message && <Notice tone="error">{message}</Notice>}
    {data === "login" ? <Link className="text-amber underline" href="/admin">{t("เข้าสู่ระบบแอดมิน","Sign in as admin","စီမံသူအဖြစ် ဝင်ရန်")}</Link>
      : data ? <Management data={data} act={act} pending={pending} /> : !error && <Loading />}
  </main>;
}

function Management({data,act,pending}:{data:Data;act:Act;pending:boolean}) {
  const {t} = useLanguage();
  const [editing,setEditing] = useState<Contestant|null>(null);
  const [draw,setDraw] = useState<string[]>([]);
  const [winner,setWinner] = useState("");
  const [reason,setReason] = useState("");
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
  const certifiedWinner = contestants.find(c=>c.id===contest.decision?.winner_id);
  const finalistSet = new Set(finalists.map(x=>x.contestant_id));
  return <>
    {data.mcUrl && <Link href={data.mcUrl} className="costume-glass inline-flex min-h-11 items-center px-4 text-amber">{t("เปิดหน้าพิธีกร","Open MC screen","အစီအစဉ်တင်ဆက်သူ စာမျက်နှာဖွင့်ရန်")}</Link>}
    <section className="space-y-4 rounded-xl bg-night-2 p-4">
      <h2 className="font-semibold">{t("ผู้ประกวด","Contestants","ပြိုင်ပွဲဝင်များ")}</h2>
      {setup && <Button onClick={()=>setEditing({...blank,bib:Math.max(0,...contestants.map(c=>c.bib))+1})}>{t("เพิ่มผู้ประกวด","Add contestant","ပြိုင်ပွဲဝင် ထည့်ရန်")}</Button>}
      {editing && setup && <ContestantForm key={editing.id} draft={editing} act={act} pending={pending} onClose={()=>setEditing(null)} />}
      <ul className="divide-y divide-line">{sorted.map(c=><li key={c.id} className="flex flex-wrap items-center gap-3 py-2">
        <div className="min-w-0 flex-1"><strong>{c.bib} · {c.nickname}</strong><div className="break-words text-sm text-haze">{c.real_name} · {c.department}</div></div>
        <span className="tabular-nums text-haze">{total(c.id)} {t("โหวต","votes","မဲ")}</span>
        {finalistSet.has(c.id) && <span className="text-mint">{t("เข้ารอบ","Finalist","ဆန်ခါတင်")}</span>}
        {final && finalistSet.has(c.id) && <Button size="sm" disabled={pending} onClick={()=>act({action:"stageFinalist",id:contest.current_finalist_id===c.id?null:c.id})}>{contest.current_finalist_id===c.id?t("นำลงเวที","Clear stage","စင်မြင့်မှ ဖယ်ရန်"):t("ขึ้นเวที","Put on stage","စင်မြင့်ပေါ်တင်ရန်")}</Button>}
        {setup && <>
          <Button size="sm" onClick={()=>setEditing(c)}>{t("แก้ไข","Edit","ပြင်ရန်")}</Button>
          <Button size="sm" tone="danger" disabled={pending} onClick={()=>{
            if (confirm(t("ลบผู้ประกวดรายนี้หรือไม่","Remove this contestant?","ဤပြိုင်ပွဲဝင်ကို ဖယ်ရှားမလား"))) void act({action:"deleteContestant",id:c.id});
          }}>{t("ลบ","Remove","ဖယ်ရှားရန်")}</Button>
        </>}
      </li>)}</ul>
    </section>
    {setup && <Setup key={JSON.stringify([criteria,judges,contest.judge_ids])} data={data} act={act} pending={pending} />}
    {setup && <Button tone="primary" disabled={pending} onClick={()=>act({action:"phase",phase:"voting"})}>{t("เปิดโหวต","Open voting","မဲဖွင့်ရန်")}</Button>}
    {voting && <Button tone="primary" disabled={pending} onClick={()=>act({action:"phase",phase:"closed"})}>{t("ปิดโหวต","Close voting","မဲပိတ်ရန်")}</Button>}
    {contest.phase === "closed" && <section className="costume-glass p-4 space-y-3">
      <h2 className="font-semibold">{t("ยืนยันผู้เข้ารอบ","Confirm finalists","ဆန်ခါတင် အတည်ပြုရန်")}</h2>
      {needsDraw && <><p>{t("บันทึกผลจับสลากจากรายชื่อที่คะแนนเสมอตรงเส้นตัด","Record the draw among contestants tied at the cutoff","အမှတ်တူသူများအတွက် မဲနှိုက်ရလဒ် မှတ်တမ်းတင်ပါ")}</p>
      {tied.map(c=><label className="block" key={c.id}><input type="checkbox" checked={draw.includes(c.id)} onChange={event=>setDraw(event.target.checked?[...draw,c.id]:draw.filter(id=>id!==c.id))}/> {c.bib} · {c.nickname}</label>)}
      <Field label={t("ผลจับสลาก","Draw record","မဲနှိုက်မှတ်တမ်း")}><Input value={reason} onChange={event=>setReason(event.target.value)}/></Field></>}
      <Button tone="primary" disabled={pending || (needsDraw && (draw.length!==spots-safe.length || !reason.trim()))} onClick={()=>act({action:"finalists",contestant_ids:needsDraw?[...safe.map(c=>c.id),...draw]:sorted.slice(0,spots).map(c=>c.id),reason:needsDraw?reason:""})}>{t("เปิดรอบกรรมการ","Start judging","ဒိုင်အကဲဖြတ်မှု စတင်ရန်")}</Button>
    </section>}
    {final && <section className="costume-glass p-4 space-y-3">
      <h2 className="font-semibold">{t("รับรองผลกรรมการ","Certify judging results","ဒိုင်ရလဒ် အတည်ပြုရန်")}</h2>
      <p>{t("ใบคะแนนที่ส่งแล้ว","Scorecards submitted","ပေးပို့ပြီး ရမှတ်စာရွက်များ")} · {sheets.length}</p>
      <Button tone="primary" disabled={pending} onClick={()=>act({action:"finalize"})}>{t("รับรองผล","Certify results","ရလဒ် အတည်ပြုရန်")}</Button>
      <details className="space-y-3"><summary>{t("บันทึกคำชี้ขาดเมื่อยังเสมอ","Record the judges’ decision if tied","အမှတ်တူပါက ဒိုင်ဆုံးဖြတ်ချက် မှတ်တမ်းတင်ရန်")}</summary>
        <Field label={t("ผู้ชนะ","Winner","အနိုင်ရသူ")}><select className="w-full bg-night-2 p-2" value={winner} onChange={e=>setWinner(e.target.value)}><option value="">—</option>{contestants.filter(c=>finalistSet.has(c.id)).map(c=><option key={c.id} value={c.id}>{c.bib} · {c.nickname}</option>)}</select></Field>
        <Field label={t("เหตุผล","Reason","အကြောင်းပြချက်")}><Input value={reason} onChange={e=>setReason(e.target.value)}/></Field>
        <Button disabled={pending || !winner || !reason.trim()} onClick={()=>act({action:"decision",winner_id:winner,reason})}>{t("บันทึกคำชี้ขาด","Save decision","ဆုံးဖြတ်ချက် သိမ်းရန်")}</Button>
      </details>
    </section>}
    {contest.phase === "finalized" && <Notice tone="ok"><div>{t("รับรองผลแล้ว","Results certified","ရလဒ် အတည်ပြုပြီးပါပြီ")}</div>{certifiedWinner && <strong>{certifiedWinner.bib} · {certifiedWinner.nickname}</strong>}{contest.decision?.reason && <p>{contest.decision.reason}</p>}</Notice>}
  </>;
}
function ContestantForm({draft,act,pending,onClose}:{draft:Contestant;act:Act;pending:boolean;onClose:()=>void}) {
  const {t} = useLanguage();
  const [value,setValue] = useState(draft);
  const [uploading,setUploading] = useState(false);
  return <form className="costume-glass p-4 space-y-3" onSubmit={async e=>{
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
  const [judges,setJudges] = useState(data.contest.judge_ids ?? data.judges.filter(j=>j.selected).map(j=>j.id));
  const sample = [
    {name:t("ความสอดคล้องกับธีม","Theme fit","အပြင်အဆင်နှင့် ကိုက်ညီမှု"),max_score:35,sort:1},
    {name:t("ความคิดสร้างสรรค์","Creativity","တီထွင်ဖန်တီးမှု"),max_score:25,sort:2},
    {name:t("การแต่งกายและรายละเอียด","Styling and detail","ဝတ်စားဆင်ယင်မှုနှင့် အသေးစိတ်"),max_score:25,sort:3},
    {name:t("การนำเสนอบนเวที","Stage presentation","စင်မြင့်တင်ဆက်မှု"),max_score:15,sort:4},
  ];
  return <section className="grid gap-6 rounded-xl bg-night-2 p-4 sm:grid-cols-2">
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
    <form className="costume-glass p-4 space-y-3" onSubmit={e=>{e.preventDefault();void act({action:"judges",judge_ids:judges});}}>
      <h2 className="font-semibold">{t("เลือกกรรมการ","Select judges","ဒိုင် ရွေးရန်")}</h2>
      {data.judges.map(j=><label className="flex min-h-11 items-center gap-2" key={j.id}>
        <input type="checkbox" disabled={j.bound===false} checked={judges.includes(j.id)} onChange={e=>setJudges(e.target.checked?[...judges,j.id]:judges.filter(id=>id!==j.id))}/> {j.name}{j.bound===false && <span className="text-sm text-haze">{t("ยังไม่ผูก LINE","LINE not linked","LINE မချိတ်ရသေးပါ")}</span>}
      </label>)}
      <Button type="submit" disabled={pending || !judges.length}>{t("บันทึกกรรมการ","Save judges","ဒိုင်စာရင်း သိမ်းရန်")}</Button>
    </form>
  </section>;
}
