"use client";

import { useState } from "react";
import { restartLineLogin } from "@/lib/client";
import { useLanguage } from "@/lib/language";
import { Button, Notice } from "./ui";

export function LineLoginNotice() {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function retry() {
    setBusy(true);
    setFailed(false);
    try {
      await restartLineLogin();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return <main className="mx-auto max-w-xl space-y-4 p-5">
    <Notice tone="error">{failed
      ? t("เปิดหน้าล็อกอิน LINE ไม่สำเร็จ", "Could not open LINE sign-in.", "LINE အကောင့်ဝင်ရန် ဖွင့်၍မရပါ။")
      : t("กรุณาเข้าสู่ระบบผ่าน LINE อีกครั้ง", "Please sign in with LINE again.", "LINE အကောင့်ဖြင့် ထပ်မံဝင်ပါ။")}</Notice>
    <Button tone="primary" busy={busy} onClick={retry}>{t("เข้าสู่ระบบด้วย LINE", "Sign in with LINE", "LINE ဖြင့် အကောင့်ဝင်ရန်")}</Button>
  </main>;
}
