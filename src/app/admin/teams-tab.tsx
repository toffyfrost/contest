"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Check, ChevronDown, Phone, Plus, Shuffle, Trash2, X } from "lucide-react";
import { uploadPhoto } from "@/lib/client";
import type { Team, TeamStatus } from "@/lib/types";
import type { Act, AdminData } from "./page";
import { Button, Field, Input, Photo, PhotoPicker, Textarea, cx } from "@/components/ui";

const FILTERS: [TeamStatus | "all", string][] = [
  ["all", "ทั้งหมด"],
  ["pending", "รอยืนยัน"],
  ["approved", "ยืนยันแล้ว"],
  ["rejected", "ไม่ผ่าน"],
];
const STATUS_TEXT: Record<TeamStatus, [string, string]> = {
  pending: ["รอยืนยัน", "text-amber"],
  approved: ["ยืนยันแล้ว", "text-mint"],
  rejected: ["ไม่ผ่าน", "text-ember"],
};

export function TeamsTab({ d, act }: { d: AdminData; act: Act }) {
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
          <Button size="sm" onClick={() => confirm("สุ่มลำดับการแสดงของทีมที่ยืนยันแล้วทั้งหมด?") && act({ action: "shuffle" })}>
            <Shuffle className="size-4" /> สุ่มลำดับ
          </Button>
          <Button size="sm" tone="primary" onClick={() => act({ action: "createTeam" })}>
            <Plus className="size-4" /> เพิ่มทีมเอง
          </Button>
        </div>
      </div>

      {list.length === 0 && <p className="mt-10 text-center text-haze">ยังไม่มีทีมในหมวดนี้ ทีมที่สมัครผ่าน LINE จะขึ้นที่นี่อัตโนมัติ</p>}

      <ul className="mt-4 space-y-2">
        {list.map((t) => {
          const isOpen = open === t.id;
          const idx = approved.indexOf(t);
          return (
            <li key={t.id} className="rounded-2xl bg-night-2 ring-1 ring-line/80">
              <div className="flex items-center gap-3 p-3">
                {t.status === "approved" ? (
                  <div className="flex flex-col">
                    <button className="grid size-7 place-items-center rounded-md text-dim hover:bg-night-3 hover:text-cream disabled:opacity-25" disabled={idx === 0} onClick={() => move(t, -1)} aria-label="เลื่อนขึ้น">
                      <ArrowUp className="size-4" />
                    </button>
                    <button className="grid size-7 place-items-center rounded-md text-dim hover:bg-night-3 hover:text-cream disabled:opacity-25" disabled={idx === approved.length - 1} onClick={() => move(t, 1)} aria-label="เลื่อนลง">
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
                    <span className={STATUS_TEXT[t.status][1]}>{STATUS_TEXT[t.status][0]}</span> · {t.act_title || "ยังไม่ระบุชุดการแสดง"}
                  </p>
                </button>
                {t.status === "pending" && (
                  <div className="hidden gap-1 sm:flex">
                    <Button size="sm" tone="done" onClick={() => act({ action: "updateTeam", id: t.id, patch: { status: "approved", perform_order: approved.length + 1 } })}>
                      <Check className="size-4" /> ยืนยัน
                    </Button>
                  </div>
                )}
                <button onClick={() => setOpen(isOpen ? null : t.id)} className="grid size-9 place-items-center rounded-lg text-dim hover:bg-night-3" aria-label="รายละเอียด">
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
  const [f, setF] = useState(t);
  const [busy, setBusy] = useState(false);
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
            <Check className="size-4" /> ยืนยันทีม
          </Button>
        )}
        {t.status !== "rejected" && (
          <Button size="sm" onClick={() => act({ action: "updateTeam", id: t.id, patch: { status: "rejected", perform_order: null } })}>
            <X className="size-4" /> ไม่ผ่าน
          </Button>
        )}
        {t.status === "rejected" && (
          <Button size="sm" onClick={() => act({ action: "updateTeam", id: t.id, patch: { status: "pending" } })}>
            ย้ายกลับไปรอยืนยัน
          </Button>
        )}
        {t.lead_phone && (
          <a href={`tel:${t.lead_phone}`} className="inline-flex h-9 items-center gap-2 rounded-xl bg-night-3 px-3 text-sm font-semibold hover:bg-line">
            <Phone className="size-4" /> โทรหาหัวหน้าทีม
          </a>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
        <PhotoPicker value={f.photo_url} name={f.name} label="รูปทีม" onPick={async (file) => set("photo_url", await uploadPhoto(file, { folder: "teams" }))} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ชื่อทีม">
            <Input value={f.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="แผนก">
            <Input value={f.department} onChange={(e) => set("department", e.target.value)} />
          </Field>
          <Field label="ชื่อชุดการแสดง">
            <Input value={f.act_title} onChange={(e) => set("act_title", e.target.value)} />
          </Field>
          <Field label="จำนวนสมาชิก">
            <Input type="number" inputMode="numeric" value={f.member_count} onChange={(e) => set("member_count", Number(e.target.value))} />
          </Field>
        </div>
      </div>
      <Field label="รายละเอียดการแสดง">
        <Textarea value={f.act_desc} onChange={(e) => set("act_desc", e.target.value)} />
      </Field>
      <Field label="แนะนำทีม">
        <Textarea value={f.bio} onChange={(e) => set("bio", e.target.value)} rows={2} />
      </Field>
      <Field label="รายชื่อสมาชิก">
        <Textarea value={f.members} onChange={(e) => set("members", e.target.value)} rows={3} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="หัวหน้าทีม">
          <Input value={f.lead_name} onChange={(e) => set("lead_name", e.target.value)} />
        </Field>
        <Field label="เบอร์โทร">
          <Input type="tel" value={f.lead_phone} onChange={(e) => set("lead_phone", e.target.value)} />
        </Field>
        <Field label="LINE ID">
          <Input value={f.lead_line} onChange={(e) => set("lead_line", e.target.value)} />
        </Field>
      </div>
      <p className="text-[13px] text-dim">สมัครเมื่อ {new Date(t.created_at).toLocaleString("th-TH")}</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          size="sm"
          tone="danger"
          onClick={() => confirm(`ลบทีม "${t.name}" และคะแนนทั้งหมดของทีมนี้? ย้อนกลับไม่ได้`) && act({ action: "deleteTeam", id: t.id }).then(onClose)}
        >
          <Trash2 className="size-4" /> ลบทีม
        </Button>
        <Button tone="primary" busy={busy} disabled={!dirty} onClick={save}>
          บันทึก
        </Button>
      </div>
    </div>
  );
}
