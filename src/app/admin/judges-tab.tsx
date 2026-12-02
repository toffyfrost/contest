"use client";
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
  const bound = d.judges.filter((j) => j.line_user_id).length;
  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-amber">กรรมการ {d.judges.length} ท่าน</h2>
          <p className="text-haze tabular">เข้าระบบผ่าน LINE แล้ว {bound}/{d.judges.length}</p>
        </div>
        <Button tone="primary" onClick={() => act({ action: "saveJudge", judge: { name: `กรรมการ ${d.judges.length + 1}` } })}>
          <Plus className="size-4" /> เพิ่มกรรมการ
        </Button>
      </div>
      <p className="mt-3 text-sm text-dim">
        ส่ง “ลิงก์กรรมการ” ให้กรรมการแต่ละท่านเปิดใน LINE ระบบจะผูกบัญชี LINE กับที่นั่งกรรมการให้อัตโนมัติ (1 บัญชีต่อ 1 ที่นั่ง)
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
            label="รูป"
            onPick={async (file) => {
              const url = await uploadPhoto(file, { folder: "judges" });
              setF((x) => ({ ...x, photo_url: url }));
              await act({ action: "saveJudge", judge: { id: j.id, ...f, photo_url: url } });
            }}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ชื่อกรรมการ">
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label="ตำแหน่ง">
              <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="เช่น ผู้จัดการฝ่ายบุคคล" />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {j.line_user_id ? (
              <span className="inline-flex items-center gap-1.5 text-mint">
                <span className="size-2.5 rounded-full bg-mint shadow-[0_0_8px_rgb(82_224_168/0.8)]" /> ผูก LINE แล้ว{j.line_name ? `: ${j.line_name}` : ""}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-haze">
                <span className="size-2.5 rounded-full bg-night-3 ring-1 ring-line" /> รหัส <b className="tracking-widest text-cream tabular">{j.invite_code}</b>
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
            flash("คัดลอกลิงก์กรรมการแล้ว");
            setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? <Check className="size-4 text-mint" /> : <Copy className="size-4" />} ลิงก์กรรมการ
        </Button>
        {j.line_user_id && (
          <Button size="sm" onClick={() => confirm("ยกเลิกการผูก LINE ของกรรมการท่านนี้? จะได้รหัสใหม่") && act({ action: "unbindJudge", id: j.id })}>
            <Link2Off className="size-4" /> รีเซ็ตบัญชี
          </Button>
        )}
        <Button size="sm" tone="danger" onClick={() => confirm(`ลบ "${j.name}" และคะแนนที่ให้ไว้ทั้งหมด?`) && act({ action: "deleteJudge", id: j.id })}>
          <Trash2 className="size-4" /> ลบ
        </Button>
        <span className="flex-1" />
        <Button size="sm" tone="primary" disabled={!dirty} onClick={() => act({ action: "saveJudge", judge: { id: j.id, ...f } })}>
          บันทึก
        </Button>
      </div>
    </li>
  );
}
