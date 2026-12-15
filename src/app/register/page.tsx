"use client";

import { normalizeDigits } from "@/lib/translations";
import { useLanguage } from "@/lib/language";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { LineLoginNotice } from "@/components/line-login-notice";
import { LineLoginRequired, closeLiff, lineFetch, postJson, readJson, uploadPhoto } from "@/lib/client";
import type { Criterion, EventInfo, StageState, Team } from "@/lib/types";
import { Button, Field, Input, Loading, Notice, PhotoPicker, Textarea, Title } from "@/components/ui";

interface Me {
  user: { userId: string; name: string; picture?: string };
  event: Omit<EventInfo, "mc_key">;
  criteria: Criterion[];
  stage: StageState;
  team: Team | null;
}

const EMPTY = {
  name: "",
  photo_url: null as string | null,
  department: "",
  bio: "",
  act_title: "",
  act_desc: "",
  member_count: 3,
  members: "",
  lead_name: "",
  lead_phone: "",
  lead_line: "",
};

export default function RegisterPage() {
  const { t, date, content } = useLanguage();
  const STATUS = {
    pending: { icon: Clock3, text: t("รอทีมงานยืนยัน", "Awaiting confirmation", "အတည်ပြုချက် စောင့်ဆိုင်းနေသည်"), cls: "text-amber" },
    approved: { icon: CheckCircle2, text: t("ยืนยันแล้ว พร้อมขึ้นเวที", "Confirmed and ready to perform", "အတည်ပြုပြီးပါပြီ။ ဖျော်ဖြေရန် အသင့်ဖြစ်ပါပြီ"), cls: "text-mint" },
    rejected: { icon: XCircle, text: t("ไม่ผ่านการยืนยัน ติดต่อทีมงาน", "Registration declined. Contact the organizers.", "အတည်မပြုပါ။ ပွဲစီစဉ်သူများကို ဆက်သွယ်ပါ"), cls: "text-ember" },
  };
  const [me, setMe] = useState<Me | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState<Error | null>(null);

  async function load() {
    try {
      const d = await readJson<Me>(await lineFetch("/api/me"));
      setMe(d);
      if (d.team) {
        const t = d.team;
        setForm({
          name: t.name, photo_url: t.photo_url, department: t.department, bio: t.bio, act_title: t.act_title,
          act_desc: t.act_desc, member_count: t.member_count, members: t.members, lead_name: t.lead_name,
          lead_phone: t.lead_phone, lead_line: t.lead_line,
        });
      } else setForm((f) => ({ ...f, lead_name: f.lead_name || d.user.name }));
    } catch (e) {
      setLoadErr(e instanceof Error ? e : new Error(String(e)));
    }
  }
  useEffect(() => {
    // initial fetch from LINE-authenticated API (external system sync)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  if (loadErr instanceof LineLoginRequired) return <LineLoginNotice />;
  if (loadErr) return <main className="mx-auto max-w-xl p-5"><Notice tone="error">{loadErr.message}</Notice></main>;
  if (!me) return <Loading label={t("กำลังเชื่อมต่อ LINE…", "Connecting to LINE…", "LINE သို့ ချိတ်ဆက်နေသည်…")} />;

  const set = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const min = me.event.min_members;
  const minimum = t(`อย่างน้อย ${min} คนต่อทีม`, `At least ${min} members per team`, `တစ်ဖွဲ့လျှင် အနည်းဆုံး ${min} ဦး`);
  const team = me.team;
  const closed = !me.event.registration_open;
  const showForm = (!team && !closed) || (editing && !closed);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await postJson("/api/me", { action: "register", ...form }, true);
      setEditing(false);
      await load();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl [overflow-wrap:anywhere] px-5 pb-28 pt-[max(1rem,env(safe-area-inset-top))]">
      <Link href="/" className="-ml-2 inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm text-haze hover:text-cream">
        <ArrowLeft className="size-4" /> {content(me.event.name)}
      </Link>

      {team && !editing ? (
        <section className="rise mt-4">
          <Title>{t("ทีมของคุณ", "Your team", "သင့်အဖွဲ့")}</Title>
          <div className="mt-6 overflow-hidden rounded-3xl bg-night-2 ring-1 ring-line">
            {team.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={team.photo_url} alt={team.name} className="aspect-[4/3] w-full object-cover" />
            ) : (
              <div className="bulb-string mx-5 mt-5" aria-hidden />
            )}
            <div className="p-5">
              <p className={`flex items-center gap-2 text-sm font-semibold ${STATUS[team.status].cls}`}>
                {(() => {
                  const I = STATUS[team.status].icon;
                  return <I className="size-4" />;
                })()}
                {STATUS[team.status].text}
                {team.status === "approved" && team.perform_order ? ` · ${t("ลำดับที่", "Performance order", "ဖျော်ဖြေမည့်အစဉ်")} ${team.perform_order}` : ""}
              </p>
              <h2 className="mt-2 font-display text-2xl text-cream">{team.name}</h2>
              {team.department && <p className="text-haze">{team.department}</p>}
              <dl className="mt-4 space-y-3 text-[15px]">
                <div>
                  <dt className="text-sm text-dim">{t("ชุดการแสดง", "Performance", "ဖျော်ဖြေမှု")}</dt>
                  <dd className="font-semibold">{team.act_title}</dd>
                  {team.act_desc && <dd className="mt-0.5 text-haze">{team.act_desc}</dd>}
                </div>
                <div>
                  <dt className="text-sm text-dim">{t("สมาชิก", "Members", "အဖွဲ့ဝင်များ")}</dt>
                  <dd className="tabular">{team.member_count} {t("คน", "people", "ဦး")}</dd>
                </div>
                <div>
                  <dt className="text-sm text-dim">{t("หัวหน้าทีม", "Team leader", "အဖွဲ့ခေါင်းဆောင်")}</dt>
                  <dd>
                    {team.lead_name} · <span className="tabular">{team.lead_phone}</span>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
          {!closed ? (
            <Button className="mt-4 w-full" onClick={() => setEditing(true)}>
              {t("แก้ไขข้อมูลทีม", "Edit team details", "အဖွဲ့အချက်အလက် ပြင်ရန်")}
            </Button>
          ) : (
            <p className="mt-4 text-center text-sm text-dim">{t("ปิดรับสมัครแล้ว หากต้องแก้ไขข้อมูล ติดต่อ", "Registration has closed. For changes, contact", "စာရင်းပိတ်ပါပြီ။ ပြင်ဆင်လိုပါက ဆက်သွယ်ရန် -")} {content(me.event.contact)}</p>
          )}
          <Button tone="quiet" className="mt-2 w-full bg-transparent" onClick={closeLiff}>
            {t("ปิดหน้าต่าง", "Close window", "ဝင်းဒိုးပိတ်ရန်")}
          </Button>
        </section>
      ) : !showForm ? (
        <section className="mt-6">
          <Title>{t("ปิดรับสมัครแล้ว", "Registration closed", "စာရင်းပိတ်ပါပြီ")}</Title>
          <p className="mt-3 text-haze">{t("ขอบคุณที่สนใจ แล้วพบกันในงาน", "Thanks for your interest! See you at the event on", "စိတ်ဝင်စားပေးလို့ ကျေးဇူးတင်ပါတယ်။ ပွဲနေ့မှာ တွေ့ကြမယ်နော်။")} {date(me.event.event_date)}</p>
        </section>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-8" noValidate>
          <header>
            <Title>{team ? t("แก้ไขข้อมูลทีม", "Edit team details", "အဖွဲ့အချက်အလက် ပြင်ရန်") : t("สมัครเข้าประกวด", "Enter the contest", "ပြိုင်ပွဲဝင်ရန်")}</Title>
            {me.event.register_deadline && (
              <p className="mt-2 text-haze">{t("รับสมัครถึง", "Register by", "နောက်ဆုံးစာရင်းသွင်းရက်")} {date(me.event.register_deadline)} · {minimum}</p>
            )}
          </header>

          <fieldset className="min-w-0 space-y-4">
            <legend className="mb-3 font-display text-lg text-amber">{t("ทีม", "Team", "အဖွဲ့")}</legend>
            <PhotoPicker
              wide
              name={t("รูปทีม", "Team photo", "အဖွဲ့ဓာတ်ပုံ")}
              label={t("เพิ่มรูปทีม", "Add team photo", "အဖွဲ့ဓာတ်ပုံ ထည့်ရန်")}
              value={form.photo_url}
              onPick={async (f) => set("photo_url", await uploadPhoto(f, { viaLine: true }))}
            />
            <Field label={t("ชื่อทีม *", "Team name *", "အဖွဲ့အမည် *")}>
              <Input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={60} required placeholder={t("เช่น ลิเกบัญชีซิ่ง", "e.g. Accounting All-Stars", "ဥပမာ - စာရင်းကိုင်ကြယ်ပွင့်များ")} />
            </Field>
            <Field label={t("แผนก / สังกัด", "Department / organization", "ဌာန / အဖွဲ့အစည်း")}>
              <Input value={form.department} onChange={(e) => set("department", e.target.value)} maxLength={80} />
            </Field>
            <Field label={t("แนะนำทีมสั้นๆ", "Brief team introduction", "အဖွဲ့မိတ်ဆက် အကျဉ်း")} hint={`${form.bio.length}/300`}>
              <Textarea value={form.bio} onChange={(e) => set("bio", e.target.value)} maxLength={300} />
            </Field>
          </fieldset>

          <fieldset className="min-w-0 space-y-4">
            <legend className="mb-3 font-display text-lg text-amber">{t("การแสดง", "Performance", "ဖျော်ဖြေမှု")}</legend>
            <p className="text-sm leading-relaxed text-haze">
              {t(
                "ชื่อและรายละเอียดการแสดงที่เขียนเป็นภาษาพม่าจะส่งไปยัง MyMemory เพื่อแปลเป็นไทยและอังกฤษให้กรรมการและพิธีกรอ่าน กรุณาอย่าใส่ข้อมูลส่วนตัวในสองช่องนี้",
                "Burmese performance titles and descriptions are sent to MyMemory for Thai and English translation for judges and the host. Please leave personal information out of these two fields.",
                "မြန်မာလို ရေးထားသော ဖျော်ဖြေမှုအမည်နှင့် ဖော်ပြချက်ကို ဒိုင်များနှင့် အစီအစဉ်မှူး ဖတ်နိုင်ရန် MyMemory သို့ ပို့ပြီး ထိုင်းနှင့် အင်္ဂလိပ်ဘာသာသို့ ပြန်ဆိုပါမည်။ ဤအကွက်နှစ်ခုတွင် ကိုယ်ရေးကိုယ်တာ အချက်အလက် မထည့်ပါနှင့်။",
              )}
            </p>
            <Field label={t("ชื่อชุดการแสดง *", "Performance title *", "ဖျော်ဖြေမှုအမည် *")}>
              <Input value={form.act_title} onChange={(e) => set("act_title", e.target.value)} maxLength={100} required />
            </Field>
            <Field label={t("รายละเอียดการแสดงอย่างย่อ", "Brief performance description", "ဖျော်ဖြေမှုအကြောင်း အကျဉ်း")} hint={`${t("เวลาแสดง", "Duration", "ဖျော်ဖြေချိန်")} ${me.event.act_minutes_min}–${me.event.act_minutes_max} ${t("นาที", "min", "မိနစ်")} · ${form.act_desc.length}/500`}>
              <Textarea value={form.act_desc} onChange={(e) => set("act_desc", e.target.value)} maxLength={500} rows={4} />
            </Field>
            <Field label={t("จำนวนสมาชิก *", "Number of members *", "အဖွဲ့ဝင်အရေအတွက် *")} hint={minimum}>
              <div className="flex items-center gap-2">
                <Button type="button" className="size-12 text-xl" onClick={() => set("member_count", Math.max(1, form.member_count - 1))} aria-label={t("ลดจำนวน", "Decrease member count", "အဖွဲ့ဝင်အရေအတွက် လျှော့ရန်")}>
                  −
                </Button>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={me.event.min_members}
                  value={form.member_count}
                  onChange={(e) => set("member_count", Number(e.target.value))}
                  className="w-24 text-center tabular"
                />
                <Button type="button" className="size-12 text-xl" onClick={() => set("member_count", form.member_count + 1)} aria-label={t("เพิ่มจำนวน", "Increase member count", "အဖွဲ့ဝင်အရေအတွက် တိုးရန်")}>
                  +
                </Button>
              </div>
            </Field>
            <Field label={t("รายชื่อสมาชิก", "Member names", "အဖွဲ့ဝင်အမည်များ")} hint={t("บรรทัดละ 1 คน", "One name per line", "တစ်ကြောင်းလျှင် တစ်ဦး")}>
              <Textarea value={form.members} onChange={(e) => set("members", e.target.value)} rows={4} />
            </Field>
          </fieldset>

          <fieldset className="min-w-0 space-y-4">
            <legend className="mb-3 font-display text-lg text-amber">{t("หัวหน้าทีม", "Team leader", "အဖွဲ့ခေါင်းဆောင်")}</legend>
            <Field label={t("ชื่อ-นามสกุล *", "Full name *", "အမည်အပြည့်အစုံ *")}>
              <Input value={form.lead_name} onChange={(e) => set("lead_name", e.target.value)} autoComplete="name" />
            </Field>
            <Field label={t("เบอร์โทรศัพท์ *", "Phone number *", "ဖုန်းနံပါတ် *")}>
              <Input type="tel" inputMode="tel" value={form.lead_phone} onChange={(e) => set("lead_phone", normalizeDigits(e.target.value))} autoComplete="tel" placeholder="08x-xxx-xxxx" />
            </Field>
            <Field label="LINE ID">
              <Input value={form.lead_line} onChange={(e) => set("lead_line", e.target.value)} />
            </Field>
          </fieldset>

          {error && <Notice tone="error">{error}</Notice>}

          <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-night/90 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
            <div className="mx-auto flex max-w-xl gap-2">
              {team && (
                <Button type="button" onClick={() => setEditing(false)}>
                  {t("ยกเลิก", "Cancel", "မလုပ်တော့ပါ")}
                </Button>
              )}
              <Button tone="primary" size="lg" className="flex-1" busy={busy} type="submit">
                {team ? t("บันทึกการแก้ไข", "Save changes", "သိမ်းရန်") : t("ส่งใบสมัคร", "Submit registration", "စာရင်းသွင်းရန်")}
              </Button>
            </div>
          </div>
        </form>
      )}
    </main>
  );
}
