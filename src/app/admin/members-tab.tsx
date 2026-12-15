"use client";
import { adminTimestamp } from "./util";
import { useLanguage } from "@/lib/language";
import { useState } from "react";
import { Search } from "lucide-react";
import type { Act, AdminData } from "./page";
import { Input, Photo, cx } from "@/components/ui";

/**
 * Everyone who has opened the app through LINE. The admin picks each
 * person's role: ผู้ใช้ทั่วไป, กรรมการ (bound to a judge seat), or แอดมิน.
 */
export function MembersTab({ d, act }: { d: AdminData; act: Act }) {
  const { t: tr, lang } = useLanguage();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const seatOf = (uid: string) => d.judges.find((j) => j.line_user_id === uid);
  const teamOf = (uid: string) => d.teams.find((t) => t.line_user_id === uid);
  const list = d.members.filter((m) => !q || m.name.toLowerCase().includes(q.toLowerCase()));

  const setRole = async (uid: string, role: string) => {
    if (role === "admin" && !confirm(tr("ให้สิทธิ์แอดมิน? คนนี้จะเข้าหลังบ้านและแก้ไขทุกอย่างได้", "Grant admin access? This person will be able to edit everything in the admin panel.", "စီမံခန့်ခွဲခွင့် ပေးမလား။ ဤသူသည် စီမံရေးစာမျက်နှာရှိ အရာအားလုံးကို ပြင်နိုင်ပါမည်။"))) return;
    setBusy(uid);
    await act({ action: "setRole", lineUserId: uid, role });
    setBusy(null);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h2 className="font-display text-2xl text-amber">{tr("สมาชิกและสิทธิ์", "Members and roles", "အဖွဲ့ဝင်များနှင့် လုပ်ပိုင်ခွင့်များ")}</h2>
      <p className="mt-1 text-[15px] text-haze">
        {tr("ทุกคนที่เปิดระบบผ่าน LINE จะขึ้นที่นี่อัตโนมัติ เลือกสิทธิ์ให้แต่ละคน: ผู้ใช้ทั่วไปสมัครทีมและดูอันดับ, กรรมการให้คะแนนได้, แอดมินเข้าได้ทุกหน้า", "Everyone who opens the app via LINE appears here automatically. Assign roles here. Users can register teams and view rankings, judges can score, and admins can access every page.", "LINE မှ ဝင်သူတိုင်း ဤနေရာတွင် အလိုအလျောက် ပေါ်လာပါမည်။ လုပ်ပိုင်ခွင့် ရွေးပေးပါ။ သုံးစွဲသူများက အသင်းစာရင်းသွင်းပြီး အဆင့်ကြည့်နိုင်သည်။ ဒိုင်များက အမှတ်ပေးနိုင်ပြီး စီမံသူများက စာမျက်နှာအားလုံး ဝင်နိုင်သည်။")}
      </p>
      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr("ค้นหาชื่อ LINE", "Search LINE names", "LINE အမည်ရှာရန်")} className="pl-10" />
      </div>

      {d.members.length === 0 && (
        <p className="mt-10 text-center text-haze">{tr("ยังไม่มีใครเปิดระบบผ่าน LINE ส่งลิงก์หรือพิมพ์ “งานวัด” ใน LINE OA ให้กรรมการเปิดก่อน แล้วกลับมากำหนดสิทธิ์ที่นี่", "Nobody has opened the app via LINE yet. Send judges the link or have them type “งานวัด” in LINE OA to open it. Then assign roles here.", "LINE မှ ဝင်သူ မရှိသေးပါ။ ဒိုင်များထံ လင့်ခ်ပို့ပါ သို့မဟုတ် LINE OA တွင် “งานวัด” ဟု ရိုက်ပြီး ဖွင့်ခိုင်းပါ။ ထို့နောက် ဤနေရာတွင် လုပ်ပိုင်ခွင့် သတ်မှတ်ပါ။")}</p>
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
                <p className="truncate font-semibold">{m.name || tr("(ไม่มีชื่อ)", "(No name)", "(အမည်မရှိ)")}</p>
                <p className="truncate text-[13px] text-dim">
                  {[seat && tr(`กรรมการ: ${seat.name}`, `Judge: ${seat.name}`, `ဒိုင် ${seat.name}`), team && tr(`ทีม ${team.name}`, `Team ${team.name}`, `အသင်း ${team.name}`)].filter(Boolean).join(" · ") ||
                    tr(`เข้าล่าสุด ${adminTimestamp(m.last_seen, lang)}`, `Last seen ${adminTimestamp(m.last_seen, lang)}`, `နောက်ဆုံးဝင်ချိန် ${adminTimestamp(m.last_seen, lang)}`)}
                </p>
              </div>
              <select
                value={value}
                disabled={busy === m.line_user_id}
                onChange={(e) => setRole(m.line_user_id, e.target.value)}
                aria-label={tr(`สิทธิ์ของ ${m.name}`, `Role for ${m.name}`, `${m.name} ၏ လုပ်ပိုင်ခွင့်`)}
                className={cx(
                  "h-10 rounded-xl bg-night-3 px-3 text-[15px] font-semibold ring-1 ring-line focus:outline-none focus:ring-2 focus:ring-amber",
                  value === "admin" ? "text-sky" : value.startsWith("judge") ? "text-amber" : "text-cream",
                )}
              >
                <option value="user">{tr("ผู้ใช้ทั่วไป", "User", "သုံးစွဲသူ")}</option>
                {d.judges.map((j) => (
                  <option key={j.id} value={`judge:${j.id}`} disabled={Boolean(j.line_user_id && j.line_user_id !== m.line_user_id)}>
                    {tr("กรรมการ:", "Judge:", "ဒိုင်")} {j.name}
                    {j.line_user_id && j.line_user_id !== m.line_user_id ? tr(" (มีคนแล้ว)", " (taken)", " (နေရာပြည့်)") : ""}
                  </option>
                ))}
                <option value="admin">{tr("แอดมิน", "Admin", "စီမံသူ")}</option>
              </select>
            </li>
          );
        })}
      </ul>
      {d.judges.length === 0 && <p className="mt-3 text-sm text-dim">{tr("ยังไม่มีที่นั่งกรรมการ เพิ่มได้ที่แท็บ “กรรมการ”", "No judge seats yet. Add one under Judges.", "ဒိုင်နေရာ မရှိသေးပါ။ ဒိုင်များတွင် ထည့်ပါ။")}</p>}
    </div>
  );
}
