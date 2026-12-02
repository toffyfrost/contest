"use client";
import { useState } from "react";
import { uploadPhoto } from "@/lib/client";
import type { EventInfo } from "@/lib/types";
import type { Act, AdminData } from "./page";
import { appLink } from "./judges-tab";
import { Button, Field, Input, PhotoPicker, Textarea, Toggle } from "@/components/ui";

export function EventTab({ d, act, flash }: { d: AdminData; act: Act; flash: (s: string) => void }) {
  const [f, setF] = useState<EventInfo>(d.event);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof EventInfo>(k: K, v: EventInfo[K]) => setF((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(d.event);

  const save = async () => {
    setBusy(true);
    const ok = await act({ action: "saveEvent", patch: { ...f, min_members: Number(f.min_members), act_minutes_min: Number(f.act_minutes_min), act_minutes_max: Number(f.act_minutes_max) } });
    setBusy(false);
    if (ok) flash("บันทึกแล้ว");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-10 pb-10">
      <section className="space-y-4">
        <h2 className="font-display text-2xl text-amber">ข้อมูลงาน</h2>
        <Toggle checked={f.registration_open} onChange={(v) => set("registration_open", v)} label={f.registration_open ? "เปิดรับสมัคร" : "ปิดรับสมัคร"} />
        <Field label="ชื่องาน">
          <Input value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="คำโปรย">
          <Input value={f.tagline} onChange={(e) => set("tagline", e.target.value)} />
        </Field>
        <Field label="รายละเอียดงาน">
          <Textarea value={f.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="วันแข่งขัน">
            <Input type="date" value={f.event_date ?? ""} onChange={(e) => set("event_date", e.target.value || null)} />
          </Field>
          <Field label="ปิดรับสมัคร">
            <Input type="date" value={f.register_deadline ?? ""} onChange={(e) => set("register_deadline", e.target.value || null)} />
          </Field>
          <Field label="สถานที่">
            <Input value={f.venue} onChange={(e) => set("venue", e.target.value)} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="สมาชิกขั้นต่ำ (คน)">
            <Input type="number" inputMode="numeric" value={f.min_members} onChange={(e) => set("min_members", Number(e.target.value))} />
          </Field>
          <Field label="เวลาแสดงต่ำสุด (นาที)">
            <Input type="number" inputMode="numeric" value={f.act_minutes_min} onChange={(e) => set("act_minutes_min", Number(e.target.value))} />
          </Field>
          <Field label="เวลาแสดงสูงสุด (นาที)">
            <Input type="number" inputMode="numeric" value={f.act_minutes_max} onChange={(e) => set("act_minutes_max", Number(e.target.value))} />
          </Field>
        </div>
        <Field label="กติกา" hint="บรรทัดละ 1 ข้อ">
          <Textarea value={f.rules} onChange={(e) => set("rules", e.target.value)} rows={6} />
        </Field>
        <Field label="รางวัล" hint="บรรทัดละ 1 อันดับ">
          <Textarea value={f.prizes} onChange={(e) => set("prizes", e.target.value)} rows={3} />
        </Field>
        <Field label="ติดต่อสอบถาม">
          <Input value={f.contact} onChange={(e) => set("contact", e.target.value)} placeholder="เช่น คุณเอ ฝ่ายการตลาด โทร 1234" />
        </Field>
        <div>
          <span className="mb-1.5 block text-sm font-medium text-haze">โปสเตอร์</span>
          <div className="max-w-sm">
            <PhotoPicker wide value={f.poster_url} name="โปสเตอร์" label="อัปโหลดโปสเตอร์" onPick={async (file) => set("poster_url", await uploadPhoto(file, { folder: "poster" }))} />
          </div>
          {f.poster_url && (
            <Button size="sm" className="mt-2" onClick={() => set("poster_url", null)}>
              เอาโปสเตอร์ออก
            </Button>
          )}
        </div>
        <div className="sticky bottom-3 flex justify-end">
          <Button tone="primary" size="lg" busy={busy} disabled={!dirty} onClick={save}>
            บันทึกข้อมูลงาน
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-amber">ลิงก์สำหรับแชร์</h2>
        <LinkRow label="หน้าหลัก / สมัคร (ส่งในกลุ่ม LINE)" url={appLink("/")} flash={flash} />
        <LinkRow label="สมัครโดยตรง" url={appLink("/register")} flash={flash} />
        <LinkRow label="อันดับคะแนน (ผู้ชม)" url={appLink("/board")} flash={flash} />
        <LinkRow label="พิธีกร (ห้ามแชร์สาธารณะ)" url={appLink(`/mc?k=${d.event.mc_key}`)} flash={flash} />
      </section>

      <section className="space-y-3 rounded-2xl p-4 ring-1 ring-ember/50">
        <h2 className="font-display text-xl text-ember">โซนอันตราย</h2>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" tone="danger" onClick={() => confirm("ลบคะแนนทั้งหมดของทุกทีม? ใช้ก่อนเริ่มงานจริงหลังซ้อม ย้อนกลับไม่ได้") && act({ action: "clearScores" }).then((ok) => ok && flash("ล้างคะแนนแล้ว"))}>
            ล้างคะแนนทั้งหมด
          </Button>
          <Button size="sm" tone="danger" onClick={() => confirm("รีเซ็ตกิจกรรม?\n• ลบคะแนนและสถานะการแสดงทั้งหมด\n• ซ่อนอันดับจากผู้ชม\n• ข้อมูลทีม ลำดับการแสดง กรรมการ และการตั้งค่า ไม่หาย") && act({ action: "resetEvent" }).then((ok) => ok && flash("รีเซ็ตกิจกรรมแล้ว ข้อมูลทีมยังอยู่"))}>
            รีเซ็ตกิจกรรม (ข้อมูลทีมไม่หาย)
          </Button>
          <Button
            size="sm"
            tone="danger"
            onClick={() => {
              const typed = prompt("ล้างข้อมูลทั้งหมด: ลบทีมที่สมัคร คะแนน และสถานะการแสดงทั้งหมด ย้อนกลับไม่ได้\n(ไม่ลบ: การตั้งค่างาน เกณฑ์คะแนน ที่นั่งกรรมการ สมาชิกและสิทธิ์)\n\nพิมพ์คำว่า ล้างข้อมูล เพื่อยืนยัน");
              if (typed === null) return;
              act({ action: "wipeAll", confirm: typed.trim() }).then((ok) => ok && flash("ล้างข้อมูลทั้งหมดแล้ว"));
            }}
          >
            ล้างข้อมูล (หายทั้งหมด)
          </Button>
          <Button size="sm" tone="danger" onClick={() => confirm("สร้างลิงก์พิธีกรใหม่? ลิงก์เดิมจะใช้ไม่ได้") && act({ action: "regenMcKey" })}>
            เปลี่ยนลิงก์พิธีกร
          </Button>
        </div>
      </section>
    </div>
  );
}

function LinkRow({ label, url, flash }: { label: string; url: string; flash: (s: string) => void }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-night-2 px-4 py-3 ring-1 ring-line/70">
      <div className="min-w-0 flex-1">
        <p className="text-sm text-haze">{label}</p>
        <p className="truncate text-[13px] text-dim">{url}</p>
      </div>
      <Button
        size="sm"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          flash("คัดลอกแล้ว");
        }}
      >
        คัดลอก
      </Button>
    </div>
  );
}
