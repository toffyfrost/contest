"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Check, Copy, ExternalLink, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button, Loading, Notice, Title } from "@/components/ui";
import { readJson, useLive } from "@/lib/client";
import { useLanguage } from "@/lib/language";

type ShareData = { mcUrl: string; contest: { phase: string } };
const subscribeToOrigin = () => () => {};
const getOrigin = () => window.location.origin;

export default function CostumeSharePage() {
  const { t } = useLanguage();
  const origin = useSyncExternalStore(subscribeToOrigin, getOrigin, () => "");
  const [copied, setCopied] = useState(false);
  const { data, error, online, refresh } = useLive(async () => {
    const response = await fetch("/api/costume/admin", { cache: "no-store" });
    if (response.status === 401) return "login" as const;
    return readJson<ShareData>(response);
  }, 10000);
  const publicUrl = origin ? new URL("/costume", origin).toString() : "";
  const mcUrl = origin && data && data !== "login" ? new URL(data.mcUrl, origin).toString() : "";

  async function copyLink() {
    if (!publicUrl) return;
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return <main className="costume-shell mx-auto min-h-dvh max-w-4xl space-y-5 px-5 pb-12 pt-4">
    <Link href="/admin?activity=fair-favorite" className="inline-flex min-h-11 items-center text-haze hover:text-cream">
      {t("กลับไปควบคุมเวที", "Back to stage control", "စင်မြင့်ထိန်းချုပ်မှုသို့ ပြန်ရန်")}
    </Link>
    <header className="space-y-2">
      <Title>{t("QR และลิงก์โหวตขวัญใจงานวัด", "Fair Favorite voting QR & link", "ပွဲတော်အကြိုက်ဆုံး မဲပေးရန် QR နှင့်လင့်ခ်")}</Title>
      <p className="max-w-2xl text-haze">{t("แสดง QR บนจอหรือส่งลิงก์ให้ผู้ร่วมงานสแกน แล้วเลือกผู้เข้าประกวดได้หนึ่งคนต่ออุปกรณ์", "Display this QR or share the link with attendees. Each device can vote for one contestant.", "QR ကိုပြသခြင်း သို့မဟုတ် လင့်ခ်မျှဝေခြင်းဖြင့် တက်ရောက်သူများက ပြိုင်ပွဲဝင်တစ်ဦးကို မဲပေးနိုင်သည်။ စက်တစ်ခုလျှင် တစ်ကြိမ်သာ မဲပေးနိုင်သည်။")}</p>
    </header>

    {error && <Notice tone="error">{error}</Notice>}
    {data === "login" && <section className="costume-glass space-y-3 p-5">
      <Notice>{t("หน้านี้สำหรับผู้คุมการแข่งขัน กรุณาเข้าสู่ระบบแอดมินเพื่อดู QR และลิงก์พิธีกร", "This page is for contest staff. Sign in as an admin to access the QR and MC link.", "ဤစာမျက်နှာသည် ပြိုင်ပွဲတာဝန်ရှိသူများအတွက် ဖြစ်သည်။ QR နှင့် MC လင့်ခ်ကို အသုံးပြုရန် စီမံသူအဖြစ် ဝင်ပါ။")}</Notice>
      <Link className="text-amber underline underline-offset-4" href="/admin?activity=fair-favorite">{t("เข้าสู่ระบบแอดมิน", "Admin sign in", "စီမံသူအဖြစ် ဝင်ရန်")}</Link>
    </section>}
    {data && data !== "login" ? <section className="costume-glass grid gap-6 p-5 sm:grid-cols-[minmax(0,1fr)_minmax(16rem,0.9fr)] sm:items-center sm:p-7">
      <div className="flex flex-col items-center gap-4">
        <div className="rounded-3xl bg-white p-4 shadow-[0_12px_30px_rgb(0_0_0/0.25)]">
          {publicUrl ? <QRCodeSVG value={publicUrl} size={256} level="H" includeMargin title={t("QR สำหรับหน้าโหวตสาธารณะ", "QR code for the public voting page", "အများပြည်သူ မဲပေးရန် QR ကုဒ်")} /> : <div className="size-64 animate-pulse rounded-xl bg-night-2" aria-label={t("กำลังสร้าง QR", "Generating QR", "QR ဖန်တီးနေသည်")} />}
        </div>
        <p className="text-center text-sm text-haze">{t("สแกนเพื่อเปิดหน้าโหวตสาธารณะ", "Scan to open the public voting page", "အများပြည်သူ မဲပေးရန် စကင်ဖတ်ပါ")}</p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <h2 className="font-semibold text-cream">{t("ลิงก์โหวตรอบแรก", "First-round voting link", "ပထမအဆင့် မဲပေးရန်လင့်ခ်")}</h2>
          <div className="break-all rounded-xl bg-night-2 px-4 py-3 text-sm text-haze ring-1 ring-line" aria-live="polite">{publicUrl || t("กำลังสร้างลิงก์…", "Preparing link…", "လင့်ခ် ပြင်ဆင်နေသည်…")}</div>
          <Button type="button" className="w-full" onClick={copyLink} disabled={!publicUrl}>
            {copied ? <Check className="size-4 text-mint" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
            {copied ? t("คัดลอกแล้ว", "Copied", "ကူးယူပြီးပါပြီ") : t("คัดลอกลิงก์โหวต", "Copy voting link", "မဲပေးရန်လင့်ခ် ကူးယူရန်")}
          </Button>
        </div>

        <div className="space-y-2 border-t border-line pt-4">
          <h2 className="font-semibold text-cream">{t("หน้าสำหรับทีมงาน", "Staff screens", "ဝန်ထမ်းများအတွက် မျက်နှာပြင်များ")}</h2>
          <div className="grid gap-2">
            <Button type="button" tone="live" className="w-full" onClick={() => publicUrl && window.open(publicUrl, "_blank", "noopener,noreferrer")} disabled={!publicUrl}>
              <ExternalLink className="size-4" aria-hidden="true" /> {t("เปิดหน้าโหวตในแท็บใหม่", "Open voting page in a new tab", "မဲပေးစာမျက်နှာကို tab အသစ်တွင်ဖွင့်ရန်")}
            </Button>
            {mcUrl && <Button type="button" className="w-full" onClick={() => window.open(mcUrl, "_blank", "noopener,noreferrer")}>
              <ExternalLink className="size-4" aria-hidden="true" /> {t("เปิดหน้าพิธีกรในแท็บใหม่", "Open MC screen in a new tab", "MC စာမျက်နှာကို tab အသစ်တွင်ဖွင့်ရန်")}
            </Button>}
          </div>
        </div>

        <p className="text-sm text-haze" role="status">
          <QrCode className="mr-1 inline size-4 align-text-bottom text-amber" aria-hidden="true" />
          {t(`สถานะกิจกรรม: ${phaseText(data.contest.phase, "th")}`, `Contest status: ${phaseText(data.contest.phase, "en")}`, `ပြိုင်ပွဲအခြေအနေ: ${phaseText(data.contest.phase, "my")}`)}
        </p>
      </div>
    </section> : !error && data !== "login" && <div className="costume-glass flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <Loading />
      {!online && <Button onClick={refresh}>{t("ลองอีกครั้ง", "Try again", "ထပ်ကြိုးစားပါ")}</Button>}
    </div>}
  </main>;
}

function phaseText(phase: string, lang: "th" | "en" | "my") {
  const labels = {
    setup: { th: "เตรียมการแข่งขัน", en: "Setup", my: "ပြင်ဆင်နေသည်" },
    voting: { th: "เปิดโหวต", en: "Voting open", my: "မဲပေးနေသည်" },
    closed: { th: "ปิดโหวต", en: "Voting closed", my: "မဲပိတ်ထားသည်" },
    final: { th: "รอบกรรมการ", en: "Final judging", my: "နောက်ဆုံးအဆင့်" },
    finalized: { th: "รับรองผลแล้ว", en: "Results certified", my: "ရလဒ်အတည်ပြုပြီး" },
  } as const;
  return labels[phase as keyof typeof labels]?.[lang] ?? phase;
}
