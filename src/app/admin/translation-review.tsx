"use client";
import { useState } from "react";
import { Button, Field, Textarea } from "@/components/ui";
import { useLanguage } from "@/lib/language";
import type { Act, AdminData } from "./page";

type Item = AdminData["translationItems"][number];
type Props = { items: Item[]; act: Act; flash: (message: string) => void };

export function TranslationReview({ items = [], act, flash }: Props) {
  const { t } = useLanguage();
  const [retrying, setRetrying] = useState(false);
  const pending = items.filter((item) => !item.en || !item.my);

  return (
    <details className="my-4 rounded-xl border border-line p-4 text-sm">
      <summary className="cursor-pointer font-semibold">
        {t("ตรวจคำแปลงานและเกณฑ์", "Review event and criteria translations", "ပွဲနှင့် စံနှုန်း ဘာသာပြန်များ စစ်ရန်")}
        <span className={pending.length ? "text-amber" : "text-mint"}>
          {" · "}{items.length ? <>{items.length - pending.length}/{items.length} {t("ครบสองภาษา", "in both languages", "နှစ်ဘာသာစလုံး ပြည့်စုံ")}</>
            : t("ไม่มีข้อความใหม่ที่ต้องแปล", "No new text to translate", "ဘာသာပြန်ရန် စာအသစ်မရှိပါ")}
        </span>
      </summary>
      <p className="my-3 leading-relaxed text-haze">
        {t(
          "เมื่อบันทึก ระบบจะส่งข้อความไทยสาธารณะของงานและเกณฑ์ไปแปลฟรีที่ MyMemory ยกเว้นข้อมูลติดต่อและข้อมูลบุคคล ระบบบันทึกคำแปลและอัปเดตหน้านี้อัตโนมัติในไม่กี่วินาที หากโควตาหมดจะแสดงภาษาไทยจนกว่าจะมีคำแปล",
          "Saving sends public Thai event and criteria text to MyMemory for free translation, excluding contact and personnel data. Translations save automatically and appear here after a few seconds. If the quota runs out, Thai appears until a translation is available.",
          "သိမ်းသောအခါ အများမြင်ရသည့် ပွဲနှင့် စံနှုန်း ထိုင်းစာများကို အခမဲ့ဘာသာပြန်ရန် MyMemory သို့ ပို့သည်။ ဆက်သွယ်ရန်နှင့် ကိုယ်ရေးအချက်အလက်များ မပါဝင်ပါ။ ဘာသာပြန်များကို အလိုအလျောက်သိမ်းပြီး စက္ကန့်အနည်းငယ်အတွင်း ဤနေရာတွင် ပြသသည်။ ခွဲတမ်းကုန်ပါက ဘာသာပြန်ရသည်အထိ ထိုင်းစာပြမည်။"
        )}
      </p>
      {pending.some((item) => !item.blocked) && (
        <Button size="sm" busy={retrying} onClick={async () => {
          setRetrying(true);
          const ok = await act({ action: "retryTranslations" });
          setRetrying(false);
          if (ok) flash(t("ส่งคำขอแปลแล้ว", "Translation requested", "ဘာသာပြန်ရန် တောင်းဆိုပြီးပါပြီ"));
        }}>
          {t("ลองแปลส่วนที่ขาดอีกครั้ง", "Retry missing translations", "လိုနေသော ဘာသာပြန်များ ပြန်ကြိုးစားရန်")}
        </Button>
      )}
      {items.map((item) => <TranslationRow key={item.source} item={item} act={act} flash={flash} />)}
    </details>
  );
}

function TranslationRow({ item, act, flash }: Omit<Props, "items"> & { item: Item }) {
  const { t } = useLanguage();
  const [draft, setDraft] = useState<{ en: string; my: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const { source, en, my, blocked } = item;
  const missing = t("รอแปล", "Pending", "စောင့်နေသည်");
  return (
    <article className="mt-4 space-y-2 border-t border-line pt-4 [overflow-wrap:anywhere]">
      <p lang="th">{source}</p>
      {blocked && (!en || !my) && <p className="text-amber">{t("ต้องแปลเอง", "Manual translation required", "ကိုယ်တိုင် ဘာသာပြန်ရန် လိုသည်")}</p>}
      {draft ? (
        <>
          {(["en", "my"] as const).map((lang) => (
            <Field key={lang} label={lang === "en" ? "English" : "မြန်မာ"}>
              <Textarea maxLength={5000} rows={2} lang={lang} disabled={saving} value={draft[lang]} onChange={(e) => setDraft({ ...draft, [lang]: e.target.value })} />
            </Field>
          ))}
          <div className="flex gap-2">
            <Button size="sm" busy={saving} disabled={!draft.en.trim() || !draft.my.trim()} onClick={async () => {
              setSaving(true);
              const ok = await act({ action: "editTranslation", source, en: draft.en.trim(), my: draft.my.trim() });
              setSaving(false);
              if (ok) {
                setDraft(null);
                flash(t("บันทึกคำแปลแล้ว", "Translations saved", "ဘာသာပြန်များ သိမ်းပြီးပါပြီ"));
              }
            }}>{t("บันทึกคำแปล", "Save translations", "ဘာသာပြန်များ သိမ်းရန်")}</Button>
            <Button size="sm" disabled={saving} onClick={() => setDraft(null)}>{t("ยกเลิก", "Cancel", "မလုပ်တော့ပါ")}</Button>
          </div>
        </>
      ) : (
        <>
          <p className="text-haze">EN · {en ? <span lang="en">{en}</span> : blocked ? "—" : missing}</p>
          <p className="text-haze">MY · {my ? <span lang="my">{my}</span> : blocked ? "—" : missing}</p>
          <Button size="sm" onClick={() => setDraft({ en: en ?? "", my: my ?? "" })}>{t("แก้คำแปล", "Edit translations", "ဘာသာပြန်များ ပြင်ရန်")}</Button>
        </>
      )}
    </article>
  );
}
