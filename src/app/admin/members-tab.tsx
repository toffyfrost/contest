"use client";
import { useState } from "react";
import { Search } from "lucide-react";
import type { Act, AdminData } from "./page";
import { Input, Photo, cx } from "@/components/ui";

/**
 * Everyone who has opened the app through LINE. The admin picks each
 * person's role: ผู้ใช้ทั่วไป, กรรมการ (bound to a judge seat), or แอดมิน.
 */
export function MembersTab({ d, act }: { d: AdminData; act: Act }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const seatOf = (uid: string) => d.judges.find((j) => j.line_user_id === uid);
  const teamOf = (uid: string) => d.teams.find((t) => t.line_user_id === uid);
  const list = d.members.filter((m) => !q || m.name.toLowerCase().includes(q.toLowerCase()));

  const setRole = async (uid: string, role: string) => {
    if (role === "admin" && !confirm("ให้สิทธิ์แอดมิน? คนนี้จะเข้าหลังบ้านและแก้ไขทุกอย่างได้")) return;
    setBusy(uid);
    await act({ action: "setRole", lineUserId: uid, role });
    setBusy(null);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h2 className="font-display text-2xl text-amber">สมาชิกและสิทธิ์</h2>
      <p className="mt-1 text-[15px] text-haze">
        ทุกคนที่เปิดระบบผ่าน LINE จะขึ้นที่นี่อัตโนมัติ เลือกสิทธิ์ให้แต่ละคน: ผู้ใช้ทั่วไปสมัครทีมและดูอันดับ, กรรมการให้คะแนนได้, แอดมินเข้าได้ทุกหน้า
      </p>
      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อ LINE" className="pl-10" />
      </div>

      {d.members.length === 0 && (
        <p className="mt-10 text-center text-haze">ยังไม่มีใครเปิดระบบผ่าน LINE ส่งลิงก์หรือพิมพ์ “งานวัด” ใน LINE OA ให้กรรมการเปิดก่อน แล้วกลับมากำหนดสิทธิ์ที่นี่</p>
      )}

      <ul className="mt-4 divide-y divide-line/60 rounded-2xl bg-night-2 ring-1 ring-line/80">
        {list.map((m) => {
          const seat = seatOf(m.line_user_id);
          const team = teamOf(m.line_user_id);
          const value = m.role === "admin" ? "admin" : seat ? `judge:${seat.id}` : "user";
          return (
            <li key={m.line_user_id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Photo src={m.picture} name={m.name} size={44} className="rounded-full" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{m.name || "(ไม่มีชื่อ)"}</p>
                <p className="truncate text-[13px] text-dim">
                  {[seat && `กรรมการ: ${seat.name}`, team && `ทีม ${team.name}`].filter(Boolean).join(" · ") ||
                    `เข้าล่าสุด ${new Date(m.last_seen).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}`}
                </p>
              </div>
              <select
                value={value}
                disabled={busy === m.line_user_id}
                onChange={(e) => setRole(m.line_user_id, e.target.value)}
                aria-label={`สิทธิ์ของ ${m.name}`}
                className={cx(
                  "h-10 rounded-xl bg-night-3 px-3 text-[15px] font-semibold ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-amber",
                  value === "admin" ? "text-sky" : value.startsWith("judge") ? "text-amber" : "text-cream",
                )}
              >
                <option value="user">ผู้ใช้ทั่วไป</option>
                {d.judges.map((j) => (
                  <option key={j.id} value={`judge:${j.id}`} disabled={Boolean(j.line_user_id && j.line_user_id !== m.line_user_id)}>
                    กรรมการ: {j.name}
                    {j.line_user_id && j.line_user_id !== m.line_user_id ? " (มีคนแล้ว)" : ""}
                  </option>
                ))}
                <option value="admin">แอดมิน</option>
              </select>
            </li>
          );
        })}
      </ul>
      {d.judges.length === 0 && <p className="mt-3 text-sm text-dim">ยังไม่มีที่นั่งกรรมการ เพิ่มได้ที่แท็บ “กรรมการ”</p>}
    </div>
  );
}
