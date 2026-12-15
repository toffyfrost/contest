"use client";

import { useLanguage } from "@/lib/language";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Gavel, Settings, Trophy, UsersRound, Crown } from "lucide-react";
import { lineFetch, readJson, useLive } from "@/lib/client";
import type { PublicData } from "@/lib/public-types";
import { Loading, Photo, Title } from "@/components/ui";

interface MeLite {
  user: { name: string; picture?: string };
  roles: { admin: boolean; judge: boolean };
  team: { name: string } | null;
}

export default function Home() {
  const { t, date, content, lang } = useLanguage();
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
  const localizedPoster = lang === "en" ? event.poster_url_en : lang === "my" ? event.poster_url_my : null;
  const posterUrl = localizedPoster || event.poster_url;
  const total = criteria.reduce((a, c) => a + c.max_score, 0);

  return (
    <main className="mx-auto max-w-xl [overflow-wrap:anywhere] px-5 pb-16 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="bulb-string -mx-5 mb-8" aria-hidden />

      {posterUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={posterUrl} alt={`${t("โปสเตอร์", "Poster", "ပိုစတာ")} ${content(event.name)}`} className="mb-6 w-full rounded-2xl ring-1 ring-line" />
      )}

      <Title className="text-[clamp(2.2rem,10vw,3.4rem)]">{content(event.name)}</Title>
      <p className="mt-3 text-lg text-cream">{content(event.tagline)}</p>

      <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-haze">
        {event.event_date && (
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 text-amber" aria-hidden />
            <dt className="sr-only">{t("วันแข่งขัน", "Contest date", "ပြိုင်ပွဲနေ့")}</dt>
            <dd>{t("แข่งขัน", "Contest", "ပြိုင်ပွဲရက်")} {date(event.event_date)}</dd>
          </div>
        )}
        {event.register_deadline && (
          <div className="flex items-center gap-2">
            <UsersRound className="size-4 text-rose" aria-hidden />
            <dt className="sr-only">{t("ปิดรับสมัคร", "Registration deadline", "စာရင်းပိတ်ရက်")}</dt>
            <dd>{t("สมัครภายใน", "Register by", "နောက်ဆုံးစာရင်းသွင်းရက်")} {date(event.register_deadline)}</dd>
          </div>
        )}
        {event.venue && <div className="flex items-center gap-2">
          <MapPin className="size-4 shrink-0 text-mint" aria-hidden />
          <dt className="sr-only">{t("สถานที่", "Venue", "ကျင်းပမည့်နေရာ")}</dt>
          <dd>{content(event.venue)}</dd>
        </div>}
      </dl>

      {me && (
        <div className="mt-7 flex items-center gap-3">
          <Photo src={me.user.picture} name={me.user.name} size={40} className="rounded-full" />
          <p className="min-w-0 text-[15px]">
            {t("สวัสดี", "Hello", "မင်္ဂလာပါ")} <b className="font-semibold">{me.user.name}</b>
            <span className="block text-[13px] text-dim">
              {[me.roles.admin && t("แอดมิน", "Admin", "စီမံသူ"), me.roles.judge && t("กรรมการ", "Judge", "ဒိုင်"), me.team && `${t("ทีม", "Team", "အဖွဲ့")} ${me.team.name}`].filter(Boolean).join(" · ") || t("ผู้ชม", "Audience", "ပရိသတ်")}
            </span>
          </p>
        </div>
      )}

      <nav className="mt-6 grid gap-3">
        {(me?.roles.judge || me?.roles.admin) && (
          <div className="grid grid-cols-2 gap-3">
            {me.roles.judge && (
              <Link href="/judge" className="flex min-h-14 px-2 py-2 text-center items-center justify-center gap-2 rounded-2xl bg-amber text-lg font-semibold text-night transition active:scale-[0.98]">
                <Gavel className="size-5" /> {t("ให้คะแนน", "Score", "အမှတ်ပေးရန်")}
              </Link>
            )}
            {me.roles.admin && (
              <Link href="/admin" className={`flex min-h-14 px-2 py-2 text-center items-center justify-center gap-2 rounded-2xl bg-sky text-lg font-semibold text-night transition active:scale-[0.98] ${me.roles.judge ? "" : "col-span-2"}`}>
                <Settings className="size-5" /> {t("หลังบ้าน", "Admin", "စီမံရန်")}
              </Link>
            )}
          </div>
        )}
        {(event.registration_open || me?.team) && (
          <Link
            href="/register"
            className="flex min-h-14 px-2 py-2 text-center items-center justify-center rounded-2xl bg-rose text-lg font-semibold text-night shadow-[0_8px_28px_-10px_rgb(255_92_138/0.9)] transition active:scale-[0.98]"
          >
            {me?.team ? t("ทีมของฉัน", "My team", "ကျွန်ုပ်၏အဖွဲ့") : t("สมัครเข้าประกวด", "Enter the contest", "ပြိုင်ပွဲဝင်ရန်")}
          </Link>
        )}
        <Link href="/costume" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-night-3 px-3 py-2 text-center font-semibold text-cream transition-colors hover:bg-line focus-visible:outline">
          <Crown className="size-4 text-amber" />
          {t("ขวัญใจงานวัด", "Temple Fair Favourite", "ဘုရားပွဲ အချစ်တော်")}
        </Link>
        <Link href="/board" className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-night-3 font-semibold transition hover:bg-line">
          <Trophy className="size-4 text-amber" /> {t("อันดับคะแนน", "Leaderboard", "အမှတ်အဆင့်ဇယား")}
        </Link>
      </nav>

      {event.description && (
        <p className="mt-8 whitespace-pre-line leading-relaxed text-haze">{content(event.description)}</p>
      )}

      {event.prizes && (
        <section className="mt-12">
          <h2 className="font-display text-xl text-amber">{t("เงินรางวัล", "Cash prizes", "ဆုကြေးငွေ")}</h2>
          <ol className="mt-3 divide-y divide-line/70">
            {content(event.prizes).split("\n").filter(Boolean).map((p, i) => (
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
          <h2 className="font-display text-xl text-amber">{t("กติกา", "Rules", "စည်းကမ်းများ")}</h2>
          <ul className="mt-3 space-y-2 text-[15px] leading-relaxed text-haze">
            {content(event.rules).split("\n").filter(Boolean).map((r, i) => (
              <li key={i} className="flex gap-3">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-rose" aria-hidden />
                {r}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-display text-xl text-amber">{t("เกณฑ์การให้คะแนน", "Scoring criteria", "အမှတ်ပေးစံနှုန်းများ")}</h2>
        <ul className="mt-3 divide-y divide-line/70">
          {criteria.map((c) => (
            <li key={c.id} className="py-3">
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-semibold">{content(c.name)}</span>
                <span className="shrink-0 text-amber tabular">{c.max_score} {t("คะแนน", "points", "မှတ်")}</span>
              </div>
              {c.description && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-haze">{content(c.description)}</p>}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-right text-sm text-dim tabular">{t("รวม", "Total", "စုစုပေါင်း")} {total} {t("คะแนน", "points", "မှတ်")} · {t("ใช้คะแนนเฉลี่ยของกรรมการ", "Based on the judges’ average score", "ဒိုင်များ၏ ပျမ်းမျှအမှတ်ဖြင့် တွက်ချက်သည်")}</p>
      </section>

      {lineup.length > 0 && (
        <p className="mt-10 text-center text-sm text-haze">{t("ทีมที่ผ่านการยืนยันแล้ว", "Confirmed teams", "အတည်ပြုပြီးသော အဖွဲ့များ")} {lineup.length} {t("ทีม", "", "ဖွဲ့")}</p>
      )}
      {event.contact && <p className="mt-2 text-center text-sm text-dim">{t("สอบถามเพิ่มเติม:", "Contact:", "ဆက်သွယ်ရန် -")} {content(event.contact)}</p>}
    </main>
  );
}
