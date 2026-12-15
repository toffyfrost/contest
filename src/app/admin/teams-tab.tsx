"use client";
import { adminTimestamp } from "./util";
import { useLanguage } from "@/lib/language";
import { useState } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, Phone, Plus, Shuffle, Trash2, X } from "lucide-react";
import { uploadPhoto } from "@/lib/client";
import type { Team, TeamStatus } from "@/lib/types";
import type { Act, AdminData } from "./page";
import { Button, Field, Input, Photo, PhotoPicker, Textarea, cx } from "@/components/ui";

export function TeamsTab({ d, act }: { d: AdminData; act: Act }) {
  const { t: tr } = useLanguage();
  const FILTERS: [TeamStatus | "all", string][] = [
    ["all", tr("ทั้งหมด", "All", "အားလုံး")],
    ["pending", tr("รอยืนยัน", "Pending", "စောင့်ဆိုင်းဆဲ")],
    ["approved", tr("ยืนยันแล้ว", "Approved", "အတည်ပြုပြီး")],
    ["rejected", tr("ไม่ผ่าน", "Rejected", "ပယ်ချထားသည်")],
  ];
  const STATUS_TEXT: Record<TeamStatus, [string, string]> = {
    pending: [tr("รอยืนยัน", "Pending", "စောင့်ဆိုင်းဆဲ"), "text-amber"],
    approved: [tr("ยืนยันแล้ว", "Approved", "အတည်ပြုပြီး"), "text-mint"],
    rejected: [tr("ไม่ผ่าน", "Rejected", "ပယ်ချထားသည်"), "text-ember"],
  };
  const [filter, setFilter] = useState<TeamStatus | "all">("all");
  const [open, setOpen] = useState<string | null>(null);
  const approved = d.teams.filter((t) => t.status === "approved");
  const list = d.teams.filter((t) => filter === "all" || t.status === filter);

  const move = (t: Team, dir: -1 | 1) => {
    const ids = approved.map((x) => x.id);
    const i = ids.indexOf(t.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    act({ action: "reorder", ids });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 overflow-x-auto rounded-xl bg-night-2 p-1 ring-1 ring-line">
          {FILTERS.map(([id, label]) => {
            const n = id === "all" ? d.teams.length : d.teams.filter((t) => t.status === id).length;
            return (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={cx("h-9 shrink-0 rounded-lg px-3 text-sm font-semibold transition", filter === id ? "bg-night-3 text-cream" : "text-dim hover:text-haze")}
              >
                {label} <span className="tabular opacity-70">{n}</span>
              </button>
            );
          })}
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => confirm(tr("สุ่มลำดับการแสดงของทีมที่ยืนยันแล้วทั้งหมด?", "Shuffle the running order of all approved teams?", "အတည်ပြုပြီး အသင်းအားလုံး၏ ဖျော်ဖြေမှုအစီအစဉ်ကို ကျပန်းစီမလား။")) && act({ action: "shuffle" })}>
            <Shuffle className="size-4" /> {tr("สุ่มลำดับ", "Shuffle order", "ကျပန်းစီရန်")}
          </Button>
          <Button size="sm" tone="primary" onClick={() => act({ action: "createTeam" })}>
            <Plus className="size-4" /> {tr("เพิ่มทีมเอง", "Add team manually", "အသင်းကိုယ်တိုင်ထည့်ရန်")}
          </Button>
        </div>
      </div>

      {list.length === 0 && <p className="mt-10 text-center text-haze">{tr("ยังไม่มีทีมในหมวดนี้ ทีมที่สมัครผ่าน LINE จะขึ้นที่นี่อัตโนมัติ", "No teams in this category yet. Teams registered via LINE appear here automatically.", "ဤအမျိုးအစားတွင် အသင်းမရှိသေးပါ။ LINE မှ စာရင်းသွင်းသောအသင်းများ ဤနေရာတွင် အလိုအလျောက် ပေါ်လာပါမည်။")}</p>}

      <ul className="mt-4 space-y-2">
        {list.map((t) => {
          const isOpen = open === t.id;
          const idx = approved.indexOf(t);
          return (
            <li key={t.id} className="rounded-2xl bg-night-2 ring-1 ring-line/80">
              <div className="flex items-center gap-3 p-3">
                {t.status === "approved" ? (
                  <div className="flex flex-col">
                    <button className="grid size-7 place-items-center rounded-md text-dim hover:bg-night-3 hover:text-cream disabled:opacity-25" disabled={idx === 0} onClick={() => move(t, -1)} aria-label={tr("เลื่อนขึ้น", "Move up", "အပေါ်ရွှေ့ရန်")}>
                      <ArrowUp className="size-4" />
                    </button>
                    <button className="grid size-7 place-items-center rounded-md text-dim hover:bg-night-3 hover:text-cream disabled:opacity-25" disabled={idx === approved.length - 1} onClick={() => move(t, 1)} aria-label={tr("เลื่อนลง", "Move down", "အောက်ရွှေ့ရန်")}>
                      <ArrowDown className="size-4" />
                    </button>
                  </div>
                ) : (
                  <span className="w-7" />
                )}
                <span className="w-6 text-center font-display text-lg text-dim tabular">{t.status === "approved" ? t.perform_order : "·"}</span>
                <Photo src={t.photo_url} name={t.name} size={48} />
                <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : t.id)} aria-expanded={isOpen}>
                  <p className="truncate font-semibold">{t.name}</p>
                  <p className="truncate text-[13px] text-dim">
                    <span className={STATUS_TEXT[t.status][1]}>{STATUS_TEXT[t.status][0]}</span> · {t.act_title || tr("ยังไม่ระบุชุดการแสดง", "No performance title yet", "ဖျော်ဖြေမှုအမည် မပေးရသေးပါ")}
                  </p>
                </button>
                {t.status === "pending" && (
                  <div className="hidden gap-1 sm:flex">
                    <Button size="sm" tone="done" onClick={() => act({ action: "updateTeam", id: t.id, patch: { status: "approved", perform_order: approved.length + 1 } })}>
                      <Check className="size-4" /> {tr("ยืนยัน", "Approve", "အတည်ပြုရန်")}
                    </Button>
                  </div>
                )}
                <button onClick={() => setOpen(isOpen ? null : t.id)} className="grid size-9 place-items-center rounded-lg text-dim hover:bg-night-3" aria-label={tr("รายละเอียด", "Details", "အသေးစိတ်")}>
                  <ChevronDown className={cx("size-5 transition-transform", isOpen && "rotate-180")} />
                </button>
              </div>
              {isOpen && <TeamEditor key={t.id + t.status} t={t} act={act} approvedCount={approved.length} onClose={() => setOpen(null)} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TeamEditor({ t, act, approvedCount, onClose }: { t: Team; act: Act; approvedCount: number; onClose: () => void }) {
  const { t: tr, lang } = useLanguage();
  const [f, setF] = useState(t);
  const [busy, setBusy] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryRequested, setRetryRequested] = useState(false);
  const set = <K extends keyof Team>(k: K, v: Team[K]) => setF((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(f) !== JSON.stringify(t);
  const save = async () => {
    setBusy(true);
    const { name, photo_url, bio, act_title, act_desc, member_count, members, lead_name, lead_phone, lead_line, department } = f;
    await act({ action: "updateTeam", id: t.id, patch: { name, photo_url, bio, act_title, act_desc, member_count: Number(member_count), members, lead_name, lead_phone, lead_line, department } });
    setBusy(false);
  };

  return (
    <div className="space-y-4 border-t border-line/70 p-4">
      <div className="flex flex-wrap gap-2">
        {t.status !== "approved" && (
          <Button size="sm" tone="done" onClick={() => act({ action: "updateTeam", id: t.id, patch: { status: "approved", perform_order: approvedCount + 1 } })}>
            <Check className="size-4" /> {tr("ยืนยันทีม", "Approve team", "အသင်းအတည်ပြုရန်")}
          </Button>
        )}
        {t.status !== "rejected" && (
          <Button size="sm" onClick={() => act({ action: "updateTeam", id: t.id, patch: { status: "rejected", perform_order: null } })}>
            <X className="size-4" /> {tr("ไม่ผ่าน", "Reject", "ပယ်ချရန်")}
          </Button>
        )}
        {t.status === "rejected" && (
          <Button size="sm" onClick={() => act({ action: "updateTeam", id: t.id, patch: { status: "pending" } })}>
            {tr("ย้ายกลับไปรอยืนยัน", "Move back to pending", "စောင့်ဆိုင်းဆဲသို့ ပြန်ရွှေ့ရန်")}
          </Button>
        )}
        {t.lead_phone && (
          <a href={`tel:${t.lead_phone}`} className="inline-flex h-9 items-center gap-2 rounded-xl bg-night-3 px-3 text-sm font-semibold hover:bg-line">
            <Phone className="size-4" /> {tr("โทรหาหัวหน้าทีม", "Call team leader", "အသင်းခေါင်းဆောင်ထံ ဖုန်းခေါ်ရန်")}
          </a>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
        <PhotoPicker value={f.photo_url} name={f.name} label={tr("รูปทีม", "Team photo", "အသင်းဓာတ်ပုံ")} onPick={async (file) => set("photo_url", await uploadPhoto(file, { folder: "teams" }))} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={tr("ชื่อทีม", "Team name", "အသင်းအမည်")}>
            <Input value={f.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label={tr("แผนก", "Department", "ဌာန")}>
            <Input value={f.department} onChange={(e) => set("department", e.target.value)} />
          </Field>
          <Field label={tr("ชื่อชุดการแสดง", "Performance title", "ဖျော်ဖြေမှုအမည်")}>
            <Input value={f.act_title} onChange={(e) => set("act_title", e.target.value)} />
          </Field>
          <Field label={tr("จำนวนสมาชิก", "Team size", "အသင်းဝင်ဦးရေ")}>
            <Input type="number" inputMode="numeric" value={f.member_count} onChange={(e) => set("member_count", Number(e.target.value))} />
          </Field>
        </div>
      </div>
      <Field label={tr("รายละเอียดการแสดง", "Performance details", "ဖျော်ဖြေမှုအသေးစိတ်")}>
        <Textarea value={f.act_desc} onChange={(e) => set("act_desc", e.target.value)} />
      </Field>
      {/[က-အ]/.test(t.act_title + t.act_desc) && (
        <div className="space-y-2">
          <Button size="sm" busy={retrying} onClick={async () => {
            setRetrying(true);
            try {
              setRetryRequested(await act({ action: "retryActTranslations", id: t.id }));
            } finally {
              setRetrying(false);
            }
          }}>
            {tr("ลองแปลการแสดงอีกครั้ง", "Retry performance translation", "ဖျော်ဖြေမှုကို ထပ်မံဘာသာပြန်ရန်")}
          </Button>
          {retryRequested && <p role="status" className="text-sm text-haze">{tr(
            "ส่งคำขอแปลแล้ว ระบบใช้ข้อความที่บันทึกล่าสุด",
            "Translation requested for the saved performance text.",
            "သိမ်းထားသော ဖျော်ဖြေမှုစာသားကို ဘာသာပြန်ရန် တောင်းဆိုပြီးပါပြီ။",
          )}</p>}
        </div>
      )}
      <Field label={tr("แนะนำทีม", "Team introduction", "အသင်းမိတ်ဆက်")}>
        <Textarea value={f.bio} onChange={(e) => set("bio", e.target.value)} rows={2} />
      </Field>
      <Field label={tr("รายชื่อสมาชิก", "Member list", "အသင်းဝင်စာရင်း")}>
        <Textarea value={f.members} onChange={(e) => set("members", e.target.value)} rows={3} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={tr("หัวหน้าทีม", "Team leader", "အသင်းခေါင်းဆောင်")}>
          <Input value={f.lead_name} onChange={(e) => set("lead_name", e.target.value)} />
        </Field>
        <Field label={tr("เบอร์โทร", "Phone number", "ဖုန်းနံပါတ်")}>
          <Input type="tel" value={f.lead_phone} onChange={(e) => set("lead_phone", e.target.value)} />
        </Field>
        <Field label="LINE ID">
          <Input value={f.lead_line} onChange={(e) => set("lead_line", e.target.value)} />
        </Field>
      </div>
      <p className="text-[13px] text-dim">{tr("สมัครเมื่อ", "Registered", "စာရင်းသွင်းချိန်")} {adminTimestamp(t.created_at, lang)}</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          size="sm"
          tone="danger"
          onClick={() => confirm(tr(`ลบทีม "${t.name}" และคะแนนทั้งหมดของทีมนี้? ย้อนกลับไม่ได้`, `Permanently delete team “${t.name}” and all its scores?`, `“${t.name}” အသင်းနှင့် ၎င်း၏ အမှတ်အားလုံးကို အပြီးဖျက်မလား။`)) && act({ action: "deleteTeam", id: t.id }).then(onClose)}
        >
          <Trash2 className="size-4" /> {tr("ลบทีม", "Delete team", "အသင်းဖျက်ရန်")}
        </Button>
        <Button tone="primary" busy={busy} disabled={!dirty} onClick={save}>
          {tr("บันทึก", "Save", "သိမ်းရန်")}
        </Button>
      </div>
    </div>
  );
}
