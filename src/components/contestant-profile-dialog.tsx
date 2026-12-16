"use client";

import { useEffect, useRef } from "react";
import { Button, Photo } from "@/components/ui";
import { useLanguage } from "@/lib/language";

export type ContestantProfile = {
  id: string;
  bib: number;
  nickname: string;
  real_name: string;
  department: string;
  photo_url: string | null;
};

export function ContestantProfileDialog({ person, onClose }: { person: ContestantProfile | null; onClose: () => void }) {
  const { t } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (person && !dialog.current?.open) dialog.current?.showModal();
    else if (!person && dialog.current?.open) dialog.current.close();
  }, [person]);

  return (
    <dialog
      ref={dialog}
      aria-label={person ? t("โปรไฟล์ผู้เข้าประกวด", "Contestant profile", "ပြိုင်ပွဲဝင် ကိုယ်ရေးအချက်အလက်") : undefined}
      onClose={onClose}
      onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}
      className="m-auto max-h-[min(92dvh,54rem)] w-[min(92vw,42rem)] max-w-none overflow-y-auto rounded-[2rem] border border-white/15 bg-night p-0 text-cream shadow-[0_28px_90px_rgb(0_0_0/0.65)] backdrop:bg-black/75"
    >
      {person && <div>
        <div className="relative grid min-h-64 max-h-[68dvh] place-items-center overflow-hidden bg-night-2">
          {person.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={person.photo_url} alt={person.nickname || person.real_name} className="max-h-[68dvh] w-full object-contain" />
          ) : <Photo src={null} name={person.nickname || person.real_name} size={144} />}
          <Button type="button" size="sm" className="absolute right-3 top-3 bg-night/85 text-cream" onClick={() => dialog.current?.close()}>
            {t("ปิด", "Close", "ပိတ်ရန်")}
          </Button>
        </div>
        <div className="space-y-1 p-5 sm:p-6">
          <p className="text-sm font-semibold text-amber">{t("หมายเลขผู้เข้าประกวด", "Contestant number", "ပြိုင်ပွဲဝင်နံပါတ်")} {person.bib}</p>
          <h2 className="text-xl font-semibold">{person.nickname || person.real_name}</h2>
          <p className="text-haze">{person.real_name}</p>
          <p className="text-sm text-haze">{person.department}</p>
        </div>
      </div>}
    </dialog>
  );
}
