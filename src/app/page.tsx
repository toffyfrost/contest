"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Gavel, Settings, Trophy, UsersRound } from "lucide-react";
import { fmtThaiDate, lineFetch, readJson, useLive } from "@/lib/client";
import type { PublicData } from "@/lib/public-types";
import { Loading, Photo, Title } from "@/components/ui";

interface MeLite {
  user: { name: string; picture?: string };
  roles: { admin: boolean; judge: boolean };
  team: { name: string } | null;
}

export default function Home() {
  const { data } = useLive(async () => readJson<PublicData>(await fetch("/api/public", { cache: "no-store" })), 15000);
  const [me, setMe] = useState<MeLite | null>(null);
  useEffect(() => {
    lineFetch("/api/me")
      .then((r) => readJson<MeLite>(r))
      .then(setMe)
      .catch(() => {});
  }, []);
  if (!data) return <Loading />;
  const { event, criteria, lineup } = data;
  const total = criteria.reduce((a, c) => a + c.max_score, 0);

  return (
    <main className="mx-auto max-w-xl px-5 pb-16 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="bulb-string -mx-5 mb-8" aria-hidden />

      {event.poster_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={event.poster_url} alt={`โปสเตอร์ ${event.name}`} className="mb-6 w-full rounded-2xl ring-1 ring-line" />
      )}

      <Title className="text-[clamp(2.2rem,10vw,3.4rem)]">{event.name}</Title>
      <p className="mt-3 text-lg text-cream">{event.tagline}</p>

      <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-haze">
        {event.event_date && (
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 text-amber" aria-hidden />
            <dt className="sr-only">วันแข่งขัน</dt>
            <dd>แข่งขัน {fmtThaiDate(event.event_date)}</dd>
          </div>
        )}
        {event.register_deadline && (
          <div className="flex items-center gap-2">
            <UsersRound className="size-4 text-rose" aria-hidden />
            <dt className="sr-only">ปิดรับสมัคร</dt>
            <dd>สมัครภายใน {fmtThaiDate(event.register_deadline)}</dd>
          </div>
        )}
      </dl>

      {me && (
        <div className="mt-7 flex items-center gap-3">
          <Photo src={me.user.picture} name={me.user.name} size={40} className="rounded-full" />
          <p className="min-w-0 text-[15px]">
            สวัสดี <b className="font-semibold">{me.user.name}</b>
            <span className="block text-[13px] text-dim">
              {[me.roles.admin && "แอดมิน", me.roles.judge && "กรรมการ", me.team && `ทีม ${me.team.name}`].filter(Boolean).join(" · ") || "ผู้ชม"}
            </span>
          </p>
        </div>
      )}

      <nav className="mt-6 grid gap-3">
        {(me?.roles.judge || me?.roles.admin) && (
          <div className="grid grid-cols-2 gap-3">
            {me.roles.judge && (
              <Link href="/judge" className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-amber text-lg font-semibold text-night transition active:scale-[0.98]">
                <Gavel className="size-5" /> ให้คะแนน
              </Link>
            )}
            {me.roles.admin && (
              <Link href="/admin" className={`flex h-14 items-center justify-center gap-2 rounded-2xl bg-sky text-lg font-semibold text-night transition active:scale-[0.98] ${me.roles.judge ? "" : "col-span-2"}`}>
                <Settings className="size-5" /> หลังบ้าน
              </Link>
            )}
          </div>
        )}
        {(event.registration_open || me?.team) && (
          <Link
            href="/register"
            className="flex h-14 items-center justify-center rounded-2xl bg-rose text-lg font-semibold text-night shadow-[0_8px_28px_-10px_rgb(255_92_138/0.9)] transition active:scale-[0.98]"
          >
            {me?.team ? "ทีมของฉัน" : "สมัครเข้าประกวด"}
          </Link>
        )}
        <Link href="/board" className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-night-3 font-semibold transition hover:bg-line">
          <Trophy className="size-4 text-amber" /> อันดับคะแนน
        </Link>
      </nav>

      {event.prizes && (
        <section className="mt-12">
          <h2 className="font-display text-xl text-amber">เงินรางวัล</h2>
          <ol className="mt-3 divide-y divide-line/70">
            {event.prizes.split("\n").filter(Boolean).map((p, i) => (
              <li key={i} className="flex items-baseline gap-3 py-2.5 text-[15px]">
                <span className="w-6 font-display text-lg text-amber tabular">{i + 1}</span>
                {p}
              </li>
            ))}
          </ol>
        </section>
      )}

      {event.rules && (
        <section className="mt-10">
          <h2 className="font-display text-xl text-amber">กติกา</h2>
          <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-haze">
            {event.rules.split("\n").filter(Boolean).map((r, i) => (
              <li key={i} className="flex gap-3">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-rose" aria-hidden />
                {r}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-display text-xl text-amber">เกณฑ์การให้คะแนน</h2>
        <ul className="mt-3 divide-y divide-line/70">
          {criteria.map((c) => (
            <li key={c.id} className="py-3">
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-semibold">{c.name}</span>
                <span className="shrink-0 text-amber tabular">{c.max_score} คะแนน</span>
              </div>
              {c.description && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-haze">{c.description}</p>}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-right text-sm text-dim tabular">รวม {total} คะแนน · ใช้คะแนนเฉลี่ยของกรรมการ</p>
      </section>

      {lineup.length > 0 && (
        <p className="mt-10 text-center text-sm text-haze">ทีมที่ผ่านการยืนยันแล้ว {lineup.length} ทีม</p>
      )}
      {event.contact && <p className="mt-2 text-center text-sm text-dim">สอบถามเพิ่มเติม: {event.contact}</p>}
    </main>
  );
}
