"use client";
import { useLanguage } from "@/lib/language";
import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { Criterion } from "@/lib/types";
import { TranslationReview } from "./translation-review";
import type { Act, AdminData } from "./page";
import { Button, Field, Input, Notice, Textarea, cx } from "@/components/ui";

type Draft = Partial<Criterion> & { key: string };
const strip = ({ key, ...c }: Draft) => {
  void key;
  return c;
};

export function CriteriaTab({ d, act, flash }: { d: AdminData; act: Act; flash: (s: string) => void }) {
  const { t: tr } = useLanguage();
  const toDraft = () => d.criteria.map((c) => ({ ...c, key: c.id }));
  const [items, setItems] = useState<Draft[]>(toDraft);
  const [busy, setBusy] = useState(false);
  const total = items.reduce((a, c) => a + (Number(c.max_score) || 0), 0);
  const dirty = JSON.stringify(items.map(strip)) !== JSON.stringify(d.criteria);
  const hasScores = d.submissions.length > 0;

  const set = (i: number, patch: Partial<Criterion>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, dir: -1 | 1) =>
    setItems((xs) => {
      const ys = [...xs];
      const j = i + dir;
      if (j < 0 || j >= ys.length) return xs;
      [ys[i], ys[j]] = [ys[j], ys[i]];
      return ys;
    });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-amber">{tr("หัวข้อการให้คะแนน", "Scoring criteria", "အမှတ်ပေးစံနှုန်းများ")}</h2>
          <p className={cx("tabular", total === 100 ? "text-mint" : "text-amber")}>
            {tr("คะแนนเต็มรวม", "Total possible points", "စုစုပေါင်း အမှတ်ပြည့်")} {total} {total !== 100 && tr("(ปกติ 100)", "(usually 100)", "(ပုံမှန် 100)")}
          </p>
        </div>
        <Button onClick={() => setItems((xs) => [...xs, { key: crypto.randomUUID(), name: "", max_score: 10, description: "" }])}>
          <Plus className="size-4" /> {tr("เพิ่มหัวข้อ", "Add criterion", "စံနှုန်းထည့်ရန်")}
        </Button>
      </div>

      <TranslationReview items={d.translationItems} act={act} flash={flash} />
      {hasScores && (
        <div className="mt-4">
          <Notice>{tr("มีคะแนนในระบบแล้ว การลบหัวข้อจะลบคะแนนของหัวข้อนั้นด้วย การแก้คะแนนเต็มไม่เปลี่ยนคะแนนที่ให้ไปแล้ว", "Scores already exist. Deleting a criterion also deletes its scores. Changing the maximum leaves existing scores unchanged.", "အမှတ်ပေးထားပြီးပါပြီ။ စံနှုန်းတစ်ခုကို ဖျက်လျှင် ယင်းအတွက် ပေးထားသောအမှတ်များပါ ပျက်ပါမည်။ အမှတ်ပြည့်ကို ပြင်လျှင် ပေးပြီးသားအမှတ်များ မပြောင်းပါ။")}</Notice>
        </div>
      )}

      <ol className="mt-5 space-y-3">
        {items.map((c, i) => (
          <li key={c.key} className="rounded-2xl bg-night-2 p-4 ring-1 ring-line/80">
            <div className="flex gap-3">
              <div className="flex flex-col items-center gap-1">
                <span className="font-display text-xl text-amber tabular">{i + 1}</span>
                <button className="grid size-8 place-items-center rounded-md text-dim hover:bg-night-3 disabled:opacity-25" disabled={i === 0} onClick={() => move(i, -1)} aria-label={tr("เลื่อนขึ้น", "Move up", "အပေါ်ရွှေ့ရန်")}>
                  <ArrowUp className="size-4" />
                </button>
                <button className="grid size-8 place-items-center rounded-md text-dim hover:bg-night-3 disabled:opacity-25" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={tr("เลื่อนลง", "Move down", "အောက်ရွှေ့ရန်")}>
                  <ArrowDown className="size-4" />
                </button>
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
                  <Field label={tr("ชื่อหัวข้อ", "Criterion name", "စံနှုန်းအမည်")}>
                    <Input value={c.name ?? ""} onChange={(e) => set(i, { name: e.target.value })} />
                  </Field>
                  <Field label={tr("คะแนนเต็ม", "Maximum points", "အမှတ်ပြည့်")}>
                    <Input type="number" inputMode="numeric" min={1} value={c.max_score ?? ""} onChange={(e) => set(i, { max_score: Number(e.target.value) })} className="tabular" />
                  </Field>
                </div>
                <Field label={tr("รายละเอียดเกณฑ์ (สำหรับกรรมการ)", "Guidance for judges", "ဒိုင်များအတွက် လမ်းညွှန်ချက်")} hint={tr("บรรทัดละ 1 ข้อ", "One item per line", "တစ်ကြောင်းလျှင် တစ်ချက်")}>
                  <Textarea value={c.description ?? ""} onChange={(e) => set(i, { description: e.target.value })} rows={3} />
                </Field>
                <Button size="sm" tone="danger" onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))} disabled={items.length <= 1}>
                  <Trash2 className="size-4" /> {tr("ลบหัวข้อ", "Delete criterion", "စံနှုန်းဖျက်ရန်")}
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="sticky bottom-3 mt-5 flex justify-end gap-2">
        {dirty && <Button onClick={() => setItems(toDraft())}>{tr("ยกเลิก", "Cancel", "မလုပ်တော့ပါ")}</Button>}
        <Button
          tone="primary"
          size="lg"
          busy={busy}
          disabled={!dirty}
          onClick={async () => {
            setBusy(true);
            const ok = await act({ action: "saveCriteria", items: items.map(strip) });
            setBusy(false);
            if (ok) flash(tr("บันทึกเกณฑ์แล้ว", "Criteria saved", "စံနှုန်းများ သိမ်းပြီးပါပြီ"));
          }}
        >
          {tr("บันทึกเกณฑ์", "Save criteria", "စံနှုန်းများ သိမ်းရန်")}
        </Button>
      </div>
    </div>
  );
}
