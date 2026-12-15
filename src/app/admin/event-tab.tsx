"use client";
import { useLanguage } from "@/lib/language";
import { useState } from "react";
import { uploadPhoto } from "@/lib/client";
import type { EventInfo } from "@/lib/types";
import { TranslationReview } from "./translation-review";
import type { Act, AdminData } from "./page";
import { appLink } from "./judges-tab";
import { Button, Field, Input, PhotoPicker, Textarea, Toggle } from "@/components/ui";

export function EventTab({ d, act, flash }: { d: AdminData; act: Act; flash: (s: string) => void }) {
  const { t: tr } = useLanguage();
  const [f, setF] = useState<EventInfo>(d.event);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof EventInfo>(k: K, v: EventInfo[K]) => setF((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(d.event);

  const save = async () => {
    setBusy(true);
    const ok = await act({ action: "saveEvent", patch: { ...f, min_members: Number(f.min_members), act_minutes_min: Number(f.act_minutes_min), act_minutes_max: Number(f.act_minutes_max) } });
    setBusy(false);
    if (ok) flash(tr("บันทึกแล้ว", "Saved", "သိမ်းပြီးပါပြီ"));
  };

  return (
    <div className="mx-auto max-w-3xl space-y-10 pb-10">
      <TranslationReview items={d.translationItems} act={act} flash={flash} />
      <section className="space-y-4">
        <h2 className="font-display text-2xl text-amber">{tr("ข้อมูลงาน", "Event details", "ပွဲအချက်အလက်")}</h2>
        <Toggle checked={f.registration_open} onChange={(v) => set("registration_open", v)} label={f.registration_open ? tr("เปิดรับสมัคร", "Registration open", "စာရင်းလက်ခံနေသည်") : tr("ปิดรับสมัคร", "Registration closed", "စာရင်းပိတ်ထားသည်")} />
        <Field label={tr("ชื่องาน", "Event name", "ပွဲအမည်")}>
          <Input value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label={tr("คำโปรย", "Tagline", "မိတ်ဆက်စာတို")}>
          <Input value={f.tagline} onChange={(e) => set("tagline", e.target.value)} />
        </Field>
        <Field label={tr("รายละเอียดงาน", "Event description", "ပွဲအကြောင်း")}>
          <Textarea value={f.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={tr("วันแข่งขัน", "Competition date", "ပြိုင်ပွဲရက်")}>
            <Input type="date" value={f.event_date ?? ""} onChange={(e) => set("event_date", e.target.value || null)} />
          </Field>
          <Field label={tr("ปิดรับสมัคร", "Registration deadline", "စာရင်းပိတ်ရက်")}>
            <Input type="date" value={f.register_deadline ?? ""} onChange={(e) => set("register_deadline", e.target.value || null)} />
          </Field>
          <Field label={tr("สถานที่", "Venue", "ကျင်းပမည့်နေရာ")}>
            <Input value={f.venue} onChange={(e) => set("venue", e.target.value)} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={tr("สมาชิกขั้นต่ำ (คน)", "Minimum team size", "အနည်းဆုံး အသင်းဝင်ဦးရေ")}>
            <Input type="number" inputMode="numeric" value={f.min_members} onChange={(e) => set("min_members", Number(e.target.value))} />
          </Field>
          <Field label={tr("เวลาแสดงต่ำสุด (นาที)", "Minimum duration (min)", "အနည်းဆုံး ဖျော်ဖြေချိန် (မိနစ်)")}>
            <Input type="number" inputMode="numeric" value={f.act_minutes_min} onChange={(e) => set("act_minutes_min", Number(e.target.value))} />
          </Field>
          <Field label={tr("เวลาแสดงสูงสุด (นาที)", "Maximum duration (min)", "အများဆုံး ဖျော်ဖြေချိန် (မိနစ်)")}>
            <Input type="number" inputMode="numeric" value={f.act_minutes_max} onChange={(e) => set("act_minutes_max", Number(e.target.value))} />
          </Field>
        </div>
        <Field label={tr("กติกา", "Rules", "စည်းကမ်းများ")} hint={tr("บรรทัดละ 1 ข้อ", "One item per line", "တစ်ကြောင်းလျှင် တစ်ချက်")}>
          <Textarea value={f.rules} onChange={(e) => set("rules", e.target.value)} rows={6} />
        </Field>
        <Field label={tr("รางวัล", "Prizes", "ဆုများ")} hint={tr("บรรทัดละ 1 อันดับ", "One place per line", "တစ်ကြောင်းလျှင် တစ်ဆု")}>
          <Textarea value={f.prizes} onChange={(e) => set("prizes", e.target.value)} rows={3} />
        </Field>
        <Field label={tr("ติดต่อสอบถาม", "Contact", "ဆက်သွယ်ရန်")}>
          <Input value={f.contact} onChange={(e) => set("contact", e.target.value)} placeholder={tr("เช่น คุณเอ ฝ่ายการตลาด โทร 1234", "e.g. A, Marketing, ext. 1234", "ဥပမာ မားကတ်တင်းဌာနမှ အေ၊ ဖုန်း 1234")} />
        </Field>
        <div className="space-y-4">
          <div>
            <h3 className="font-semibold text-cream">{tr("โปสเตอร์แยกตามภาษา", "Posters by language", "ဘာသာစကားအလိုက် ပိုစတာများ")}</h3>
            <p className="mt-1 text-sm text-haze">{tr("อัปโหลดภาพที่มีข้อความตรงกับแต่ละภาษา หากไม่มีภาพภาษาที่เลือก ระบบจะแสดงภาพภาษาไทย", "Upload artwork with text in each language. If a language image is missing, the Thai poster is shown.", "ဘာသာစကားတစ်ခုစီအတွက် သက်ဆိုင်ရာစာသားပါသော ပုံကို တင်ပါ။ ရွေးထားသောဘာသာစကား၏ပုံ မရှိလျှင် ထိုင်းပိုစတာကို ပြပါမည်။")}</p>
          </div>
          {(["poster_url", "poster_url_en", "poster_url_my"] as const).map((key) => {
            const lang = key === "poster_url" ? "th" : key === "poster_url_en" ? "en" : "my";
            const label = lang === "th" ? tr("ภาษาไทย", "Thai", "ထိုင်းဘာသာ") : lang === "en" ? "English" : "မြန်မာ";
            return <div key={key} className="max-w-sm rounded-2xl bg-night-2 p-3 ring-1 ring-line">
              <p className="mb-2 font-semibold" lang={lang}>{label}</p>
              <PhotoPicker wide value={f[key]} name={tr("โปสเตอร์", "Poster", "ပိုစတာ")} label={tr("อัปโหลดโปสเตอร์", "Upload poster", "ပိုစတာတင်ရန်")} onPick={async (file) => set(key, await uploadPhoto(file, { folder: `poster/${lang}` }))} />
              {f[key] && <Button size="sm" className="mt-2" onClick={() => set(key, null)}>{tr("เอาโปสเตอร์ออก", "Remove poster", "ပိုစတာဖယ်ရန်")} · {label}</Button>}
            </div>;
          })}
        </div>
        <div className="sticky bottom-3 flex justify-end">
          <Button tone="primary" size="lg" busy={busy} disabled={!dirty} onClick={save}>
            {tr("บันทึกข้อมูลงาน", "Save event details", "ပွဲအချက်အလက် သိမ်းရန်")}
          </Button>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-amber">{tr("ลิงก์สำหรับแชร์", "Links to share", "မျှဝေရန် လင့်ခ်များ")}</h2>
        <LinkRow label={tr("หน้าหลัก / สมัคร (ส่งในกลุ่ม LINE)", "Home / registration (LINE group)", "ပင်မစာမျက်နှာ / စာရင်းသွင်းရန် (LINE အဖွဲ့)")} url={appLink("/")} flash={flash} />
        <LinkRow label={tr("สมัครโดยตรง", "Direct registration", "တိုက်ရိုက်စာရင်းသွင်းရန်")} url={appLink("/register")} flash={flash} />
        <LinkRow label={tr("อันดับคะแนน (ผู้ชม)", "Audience leaderboard", "ပရိသတ်အတွက် အဆင့်ဇယား")} url={appLink("/board")} flash={flash} />
        <LinkRow label={tr("พิธีกร (ห้ามแชร์สาธารณะ)", "MC (keep private)", "အစီအစဉ်မှူး (အများသို့ မမျှဝေရ)")} url={appLink(`/mc?k=${d.event.mc_key}`)} flash={flash} />
      </section>

      <section className="space-y-3 rounded-2xl p-4 ring-1 ring-ember/50">
        <h2 className="font-display text-xl text-ember">{tr("โซนอันตราย", "Danger zone", "သတိထားဆောင်ရွက်ရန်")}</h2>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" tone="danger" onClick={() => confirm(tr("ลบคะแนนทั้งหมดของทุกทีม? ใช้ก่อนเริ่มงานจริงหลังซ้อม ย้อนกลับไม่ได้", "Permanently delete all teams’ scores? Use this after rehearsal and before the event.", "အသင်းအားလုံး၏ အမှတ်များကို အပြီးဖျက်မလား။ အစမ်းလေ့ကျင့်ပြီး ပွဲမစခင် သုံးပါ။")) && act({ action: "clearScores" }).then((ok) => ok && flash(tr("ล้างคะแนนแล้ว", "Scores cleared", "အမှတ်များ ဖျက်ပြီးပါပြီ")))}>
            {tr("ล้างคะแนนทั้งหมด", "Clear all scores", "အမှတ်အားလုံးဖျက်ရန်")}
          </Button>
          <Button size="sm" tone="danger" onClick={() => confirm(tr("รีเซ็ตกิจกรรม?\n• ลบคะแนนและสถานะการแสดงทั้งหมด\n• ซ่อนอันดับจากผู้ชม\n• ข้อมูลทีม ลำดับการแสดง กรรมการ และการตั้งค่า ไม่หาย", "Reset the event? This clears scores and performance statuses and hides rankings from the audience. Teams, running order, judges and settings will be kept.", "ပွဲကို အစပြန်ထားမလား။ အမှတ်နှင့် ဖျော်ဖြေမှုအခြေအနေအားလုံးကို ဖျက်ပြီး အဆင့်ဇယားကို ပရိသတ်ထံမှ ဖျောက်ပါမည်။ အသင်းများ၊ အစီအစဉ်၊ ဒိုင်များနှင့် ဆက်တင်များ ကျန်ရှိပါမည်။")) && act({ action: "resetEvent" }).then((ok) => ok && flash(tr("รีเซ็ตกิจกรรมแล้ว ข้อมูลทีมยังอยู่", "Event reset. Team data kept.", "ပွဲကို အစပြန်ထားပြီးပါပြီ။ အသင်းအချက်အလက်များ ကျန်ရှိပါသည်။")))}>
            {tr("รีเซ็ตกิจกรรม (ข้อมูลทีมไม่หาย)", "Reset event (keep teams)", "ပွဲကို အစပြန်ထားရန် (အသင်းများထားမည်)")}
          </Button>
          <Button
            size="sm"
            tone="danger"
            onClick={() => {
              const typed = prompt(tr("ล้างข้อมูลทั้งหมด: ลบทีมที่สมัคร คะแนน และสถานะการแสดงทั้งหมด ย้อนกลับไม่ได้\n(ไม่ลบ: การตั้งค่างาน เกณฑ์คะแนน ที่นั่งกรรมการ สมาชิกและสิทธิ์)\n\nพิมพ์คำว่า ล้างข้อมูล เพื่อยืนยัน", "Permanently delete all registered teams, scores and performance statuses. Event settings, criteria, judge seats, members and roles will be kept. Type ล้างข้อมูล to confirm.", "စာရင်းသွင်းထားသည့် အသင်းများ၊ အမှတ်များနှင့် ဖျော်ဖြေမှုအခြေအနေအားလုံးကို အပြီးဖျက်ပါမည်။ ပွဲဆက်တင်၊ စံနှုန်း၊ ဒိုင်နေရာ၊ အဖွဲ့ဝင်နှင့် လုပ်ပိုင်ခွင့်များ ကျန်ရှိပါမည်။ အတည်ပြုရန် ล้างข้อมูล ဟု ရိုက်ပါ။"));
              if (typed === null) return;
              act({ action: "wipeAll", confirm: typed.trim() }).then((ok) => ok && flash(tr("ล้างข้อมูลทั้งหมดแล้ว", "All contest data cleared", "ပြိုင်ပွဲဒေတာ ဖျက်ပြီးပါပြီ")));
            }}
          >
            {tr("ล้างข้อมูล (หายทั้งหมด)", "Permanently delete all team data", "အသင်းဒေတာအားလုံး အပြီးဖျက်ရန်")}
          </Button>
          <Button size="sm" tone="danger" onClick={() => confirm(tr("สร้างลิงก์พิธีกรใหม่? ลิงก์เดิมจะใช้ไม่ได้", "Generate a new MC link? The old link will stop working.", "အစီအစဉ်မှူးလင့်ခ် အသစ်လုပ်မလား။ အဟောင်းကို သုံး၍မရတော့ပါ။")) && act({ action: "regenMcKey" })}>
            {tr("เปลี่ยนลิงก์พิธีกร", "Replace MC link", "အစီအစဉ်မှူးလင့်ခ် ပြောင်းရန်")}
          </Button>
        </div>
      </section>
    </div>
  );
}

function LinkRow({ label, url, flash }: { label: string; url: string; flash: (s: string) => void }) {
  const { t: tr } = useLanguage();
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
          flash(tr("คัดลอกแล้ว", "Copied", "ကူးယူပြီးပါပြီ"));
        }}
      >
        {tr("คัดลอก", "Copy", "ကူးယူရန်")}
      </Button>
    </div>
  );
}
