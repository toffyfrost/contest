"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock3, XCircle } from "lucide-react";
import { closeLiff, fmtThaiDate, lineFetch, postJson, readJson, uploadPhoto } from "@/lib/client";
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

const STATUS = {
  pending: { icon: Clock3, text: "รอทีมงานยืนยัน", cls: "text-amber" },
  approved: { icon: CheckCircle2, text: "ยืนยันแล้ว พร้อมขึ้นเวที", cls: "text-mint" },
  rejected: { icon: XCircle, text: "ไม่ผ่านการยืนยัน ติดต่อทีมงาน", cls: "text-ember" },
};

export default function RegisterPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);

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
      setLoadErr((e as Error).message);
    }
  }
  useEffect(() => {
    // initial fetch from LINE-authenticated API (external system sync)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  if (loadErr) return <main className="mx-auto max-w-xl p-5"><Notice tone="error">{loadErr}</Notice></main>;
  if (!me) return <Loading label="กำลังเชื่อมต่อ LINE…" />;

  const set = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) => setForm((f) => ({ ...f, [k]: v }));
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
    <main className="mx-auto max-w-xl px-5 pb-28 pt-[max(1rem,env(safe-area-inset-top))]">
      <Link href="/" className="-ml-2 inline-flex h-10 items-center gap-1 rounded-lg px-2 text-sm text-haze hover:text-cream">
        <ArrowLeft className="size-4" /> {me.event.name}
      </Link>

      {team && !editing ? (
        <section className="rise mt-4">
          <Title>ทีมของคุณ</Title>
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
                {team.status === "approved" && team.perform_order ? ` · ลำดับที่ ${team.perform_order}` : ""}
              </p>
              <h2 className="mt-2 font-display text-2xl text-cream">{team.name}</h2>
              {team.department && <p className="text-haze">{team.department}</p>}
              <dl className="mt-4 space-y-3 text-[15px]">
                <div>
                  <dt className="text-sm text-dim">ชุดการแสดง</dt>
                  <dd className="font-semibold">{team.act_title}</dd>
                  {team.act_desc && <dd className="mt-0.5 text-haze">{team.act_desc}</dd>}
                </div>
                <div>
                  <dt className="text-sm text-dim">สมาชิก</dt>
                  <dd className="tabular">{team.member_count} คน</dd>
                </div>
                <div>
                  <dt className="text-sm text-dim">หัวหน้าทีม</dt>
                  <dd>
                    {team.lead_name} · <span className="tabular">{team.lead_phone}</span>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
          {!closed ? (
            <Button className="mt-4 w-full" onClick={() => setEditing(true)}>
              แก้ไขข้อมูลทีม
            </Button>
          ) : (
            <p className="mt-4 text-center text-sm text-dim">ปิดรับสมัครแล้ว หากต้องแก้ไขข้อมูล ติดต่อ {me.event.contact}</p>
          )}
          <Button tone="quiet" className="mt-2 w-full bg-transparent" onClick={closeLiff}>
            ปิดหน้าต่าง
          </Button>
        </section>
      ) : !showForm ? (
        <section className="mt-6">
          <Title>ปิดรับสมัครแล้ว</Title>
          <p className="mt-3 text-haze">ขอบคุณที่สนใจ แล้วพบกันในงาน {fmtThaiDate(me.event.event_date)}</p>
        </section>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-8" noValidate>
          <header>
            <Title>{team ? "แก้ไขข้อมูลทีม" : "สมัครเข้าประกวด"}</Title>
            {me.event.register_deadline && (
              <p className="mt-2 text-haze">รับสมัครถึง {fmtThaiDate(me.event.register_deadline)} · ทีมละ {me.event.min_members} คนขึ้นไป</p>
            )}
          </header>

          <fieldset className="space-y-4">
            <legend className="mb-3 font-display text-lg text-amber">ทีม</legend>
            <PhotoPicker
              wide
              name="รูปทีม"
              label="เพิ่มรูปทีม"
              value={form.photo_url}
              onPick={async (f) => set("photo_url", await uploadPhoto(f, { viaLine: true }))}
            />
            <Field label="ชื่อทีม *">
              <Input value={form.name} onChange={(e) => set("name", e.target.value)} maxLength={60} required placeholder="เช่น ลิเกบัญชีซิ่ง" />
            </Field>
            <Field label="แผนก / สังกัด">
              <Input value={form.department} onChange={(e) => set("department", e.target.value)} maxLength={80} />
            </Field>
            <Field label="แนะนำทีมสั้นๆ" hint={`${form.bio.length}/300`}>
              <Textarea value={form.bio} onChange={(e) => set("bio", e.target.value)} maxLength={300} />
            </Field>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="mb-3 font-display text-lg text-amber">การแสดง</legend>
            <Field label="ชื่อชุดการแสดง *">
              <Input value={form.act_title} onChange={(e) => set("act_title", e.target.value)} maxLength={100} required />
            </Field>
            <Field label="รายละเอียดการแสดงอย่างย่อ" hint={`เวลาแสดง ${me.event.act_minutes_min}–${me.event.act_minutes_max} นาที · ${form.act_desc.length}/500`}>
              <Textarea value={form.act_desc} onChange={(e) => set("act_desc", e.target.value)} maxLength={500} rows={4} />
            </Field>
            <Field label="จำนวนสมาชิก *" hint={`อย่างน้อย ${me.event.min_members} คน`}>
              <div className="flex items-center gap-2">
                <Button type="button" className="size-12 text-xl" onClick={() => set("member_count", Math.max(1, form.member_count - 1))} aria-label="ลดจำนวน">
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
                <Button type="button" className="size-12 text-xl" onClick={() => set("member_count", form.member_count + 1)} aria-label="เพิ่มจำนวน">
                  +
                </Button>
              </div>
            </Field>
            <Field label="รายชื่อสมาชิก" hint="บรรทัดละ 1 คน">
              <Textarea value={form.members} onChange={(e) => set("members", e.target.value)} rows={4} />
            </Field>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="mb-3 font-display text-lg text-amber">หัวหน้าทีม</legend>
            <Field label="ชื่อ-นามสกุล *">
              <Input value={form.lead_name} onChange={(e) => set("lead_name", e.target.value)} autoComplete="name" />
            </Field>
            <Field label="เบอร์โทรศัพท์ *">
              <Input type="tel" inputMode="tel" value={form.lead_phone} onChange={(e) => set("lead_phone", e.target.value)} autoComplete="tel" placeholder="08x-xxx-xxxx" />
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
                  ยกเลิก
                </Button>
              )}
              <Button tone="primary" size="lg" className="flex-1" busy={busy} type="submit">
                {team ? "บันทึกการแก้ไข" : "ส่งใบสมัคร"}
              </Button>
            </div>
          </div>
        </form>
      )}
    </main>
  );
}
