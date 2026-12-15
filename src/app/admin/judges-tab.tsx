"use client";
import { useLanguage } from "@/lib/language";
import { useState } from "react";
import { Check, Copy, Link2Off, Plus, Trash2 } from "lucide-react";
import { uploadPhoto } from "@/lib/client";
import type { Judge } from "@/lib/types";
import type { Act, AdminData } from "./page";
import { Button, Field, Input, PhotoPicker } from "@/components/ui";

const LIFF_ID = process.env.NEXT_PUBLIC_LIFF_ID;
export const appLink = (path: string) =>
  LIFF_ID ? `https://liff.line.me/${LIFF_ID}${path}` : `${typeof window !== "undefined" ? window.location.origin : ""}${path}`;

export function JudgesTab({ d, act, flash }: { d: AdminData; act: Act; flash: (s: string) => void }) {
  const { t: tr } = useLanguage();
  const bound = d.judges.filter((j) => j.line_user_id).length;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-amber">{tr("กรรมการ", "Judges", "ဒိုင်များ")} {d.judges.length} {tr("ท่าน", "", "ဦး")}</h2>
          <p className="text-haze tabular">{tr("เข้าระบบผ่าน LINE แล้ว", "Signed in via LINE", "LINE ဖြင့် ဝင်ပြီးသူ")} {bound}/{d.judges.length}</p>
        </div>
        <Button tone="primary" onClick={() => act({ action: "saveJudge", judge: { name: `กรรมการ ${d.judges.length + 1}` } })}>
          <Plus className="size-4" /> {tr("เพิ่มกรรมการ", "Add judge", "ဒိုင်ထည့်ရန်")}
        </Button>
      </div>
      <p className="mt-3 text-sm text-dim">
        {tr("ส่ง “ลิงก์กรรมการ” ให้กรรมการแต่ละท่านเปิดใน LINE ระบบจะผูกบัญชี LINE กับที่นั่งกรรมการให้อัตโนมัติ (1 บัญชีต่อ 1 ที่นั่ง)", "Send each judge their own judge link to open in LINE. Each seat is automatically linked to one LINE account.", "ဒိုင်တစ်ဦးစီထံ သူ့အတွက် သတ်မှတ်ထားသော ဒိုင်လင့်ခ်ကို ပို့ပြီး LINE တွင် ဖွင့်ခိုင်းပါ။ ဒိုင်တစ်နေရာလျှင် LINE အကောင့်တစ်ခု အလိုအလျောက် ချိတ်ပေးပါမည်။")}
      </p>
      <ul className="mt-5 space-y-3">
        {d.judges.map((j) => (
          <JudgeRow key={j.id} j={j} act={act} flash={flash} />
        ))}
      </ul>
    </div>
  );
}

function JudgeRow({ j, act, flash }: { j: Judge; act: Act; flash: (s: string) => void }) {
  const { t: tr } = useLanguage();
  const [f, setF] = useState({ name: j.name, title: j.title, photo_url: j.photo_url });
  const [copied, setCopied] = useState(false);
  const dirty = f.name !== j.name || f.title !== j.title || f.photo_url !== j.photo_url;
  const link = appLink(`/judge?code=${j.invite_code}`);

  return (
    <li className="rounded-2xl bg-night-2 p-4 ring-1 ring-line/80">
      <div className="flex gap-4">
        <div className="w-24 shrink-0">
          <PhotoPicker
            value={f.photo_url}
            name={f.name}
            label={tr("รูป", "Photo", "ဓာတ်ပုံ")}
            onPick={async (file) => {
              const url = await uploadPhoto(file, { folder: "judges" });
              setF((x) => ({ ...x, photo_url: url }));
              await act({ action: "saveJudge", judge: { id: j.id, ...f, photo_url: url } });
            }}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={tr("ชื่อกรรมการ", "Judge name", "ဒိုင်အမည်")}>
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label={tr("ตำแหน่ง", "Position", "ရာထူး")}>
              <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={tr("เช่น ผู้จัดการฝ่ายบุคคล", "e.g. HR manager", "ဥပမာ ဝန်ထမ်းရေးရာမန်နေဂျာ")} />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {j.line_user_id ? (
              <span className="inline-flex items-center gap-1.5 text-mint">
                <span className="size-2.5 rounded-full bg-mint shadow-[0_0_8px_rgb(82_224_168/0.8)]" /> {tr("ผูก LINE แล้ว", "LINE linked", "LINE ချိတ်ပြီး")}{j.line_name ? `: ${j.line_name}` : ""}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-haze">
                <span className="size-2.5 rounded-full bg-night-3 ring-1 ring-line" /> {tr("รหัส", "Code", "ကုဒ်")} <b className="tracking-widest text-cream tabular">{j.invite_code}</b>
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/60 pt-3">
        <Button
          size="sm"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            flash(tr("คัดลอกลิงก์กรรมการแล้ว", "Judge link copied", "ဒိုင်လင့်ခ် ကူးယူပြီးပါပြီ"));
            setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? <Check className="size-4 text-mint" /> : <Copy className="size-4" />} {tr("ลิงก์กรรมการ", "Judge link", "ဒိုင်လင့်ခ်")}
        </Button>
        {j.line_user_id && (
          <Button size="sm" onClick={() => confirm(tr("ยกเลิกการผูก LINE ของกรรมการท่านนี้? จะได้รหัสใหม่", "Unlink this judge’s LINE account and issue a new code?", "ဤဒိုင်၏ LINE အကောင့်ကို ဖြုတ်ပြီး ကုဒ်အသစ် ထုတ်မလား။")) && act({ action: "unbindJudge", id: j.id })}>
            <Link2Off className="size-4" /> {tr("รีเซ็ตบัญชี", "Reset account", "အကောင့်ပြန်သတ်မှတ်ရန်")}
          </Button>
        )}
        <Button size="sm" tone="danger" onClick={() => confirm(tr(`ลบ "${j.name}" และคะแนนที่ให้ไว้ทั้งหมด?`, `Delete “${j.name}” and all scores they gave?`, `“${j.name}” နှင့် ၎င်းပေးခဲ့သော အမှတ်အားလုံးကို ဖျက်မလား။`)) && act({ action: "deleteJudge", id: j.id })}>
          <Trash2 className="size-4" /> {tr("ลบ", "Delete", "ဖျက်ရန်")}
        </Button>
        <span className="flex-1" />
        <Button size="sm" tone="primary" disabled={!dirty} onClick={() => act({ action: "saveJudge", judge: { id: j.id, ...f } })}>
          {tr("บันทึก", "Save", "သိမ်းရန်")}
        </Button>
      </div>
    </li>
  );
}
