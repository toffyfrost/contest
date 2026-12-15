"use client";
import { useLanguage } from "@/lib/language";
import { useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Camera, LoaderCircle, WifiOff } from "lucide-react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/* ---------- Buttons ---------- */
type Tone = "primary" | "live" | "done" | "quiet" | "danger";
const tones: Record<Tone, string> = {
  primary: "bg-rose text-night hover:bg-[#ff7aa0] shadow-[0_6px_20px_-8px_rgb(255_92_138/0.8)]",
  live: "bg-amber text-night hover:bg-[#ffd36e] shadow-[0_6px_20px_-8px_rgb(255_197_71/0.8)]",
  done: "bg-mint text-night hover:bg-[#74e8bb]",
  quiet: "bg-night-3 text-cream hover:bg-line",
  danger: "bg-transparent text-ember ring-1 ring-ember/60 hover:bg-ember/10",
};

export function Button({
  tone = "quiet",
  busy,
  size = "md",
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; busy?: boolean; size?: "sm" | "md" | "lg" }) {
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      className={cx(
        "inline-flex select-none items-center justify-center gap-2 rounded-xl font-semibold transition-[background-color,transform,opacity] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45",
        size === "sm" && "h-9 px-3 text-sm",
        size === "md" && "h-11 px-4 text-[15px]",
        size === "lg" && "h-14 px-6 text-lg",
        tones[tone],
        className,
      )}
    >
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/* ---------- Form fields ---------- */
const fieldBase =
  "w-full rounded-xl bg-night-2 px-3.5 text-[16px] text-cream ring-1 ring-line placeholder:text-dim transition-shadow focus:outline-none focus:ring-2 focus:ring-amber";

export function Field({ label, hint, children, error }: { label: string; hint?: ReactNode; children: ReactNode; error?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-haze">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-sm text-ember">{error}</span> : hint ? <span className="mt-1 block text-[13px] text-dim">{hint}</span> : null}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(fieldBase, "h-12", props.className)} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cx(fieldBase, "py-3 leading-relaxed", props.className)} />;
}

export function Toggle({ checked, onChange, label, busy }: { checked: boolean; onChange: (v: boolean) => void; label: string; busy?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={busy}
      onClick={() => onChange(!checked)}
      className="group inline-flex items-center gap-3 text-left text-[15px] disabled:opacity-50"
    >
      <span className={cx("relative h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-mint" : "bg-night-3 ring-1 ring-line")}>
        <span
          className={cx(
            "absolute top-1 size-5 rounded-full transition-transform duration-200 ease-[var(--ease-out-expo)]",
            checked ? "translate-x-6 bg-night" : "translate-x-1 bg-haze",
          )}
        />
      </span>
      {label}
    </button>
  );
}

/* ---------- Photo ---------- */
export function Photo({ src, name, size = 48, className, ring }: { src?: string | null; name: string; size?: number; className?: string; ring?: string }) {
  const initials = name.replace(/^ทีม\s*/, "").trim().slice(0, 2) || "?";
  return (
    <span
      className={cx("relative inline-grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-night-3 font-display text-amber", ring, className)}
      style={{ width: size, height: size, fontSize: size * 0.34 }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name} className="size-full object-cover" />
      ) : (
        <span aria-hidden>{initials}</span>
      )}
    </span>
  );
}

export function PhotoPicker({
  value,
  onPick,
  label,
  name,
  wide,
}: {
  value: string | null;
  onPick: (file: File) => Promise<void>;
  label: string;
  name: string;
  wide?: boolean;
}) {
  const { t } = useLanguage();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className={cx(
          "group relative grid place-items-center overflow-hidden rounded-2xl bg-night-2 ring-1 ring-line ring-dashed transition hover:ring-amber",
          wide ? "aspect-[4/3] w-full" : "size-28",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={name} className="absolute inset-0 size-full object-cover" />
        ) : null}
        <span
          className={cx(
            "relative flex flex-col items-center gap-1 text-sm",
            value ? "rounded-lg bg-night/75 px-2.5 py-1.5 text-cream opacity-0 transition group-hover:opacity-100" : "text-haze",
          )}
        >
          {busy ? <LoaderCircle className="size-6 animate-spin" /> : <Camera className="size-6" />}
          {value ? t("เปลี่ยนรูป", "Change photo", "ဓာတ်ပုံပြောင်းရန်") : label}
        </span>
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          setErr(null);
          try {
            await onPick(f);
          } catch (x) {
            setErr((x as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
      {err && <p className="mt-1 text-sm text-ember">{err}</p>}
    </div>
  );
}

/* ---------- Judge bulbs: one bulb per judge, lit mint when submitted ---------- */
export function JudgeBulbs({ judges, lit, size = 14 }: { judges: { id: string; name: string }[]; lit: Set<string>; size?: number }) {
  const { t } = useLanguage();
  return (
    <ul className="flex flex-wrap items-center gap-2.5" aria-label={t("สถานะการส่งคะแนนของกรรมการ", "Judge submission status", "ဒိုင်များ၏ အမှတ်ပေးပို့မှု အခြေအနေ")}>
      {judges.map((j) => {
        const on = lit.has(j.id);
        return (
          <li key={j.id} title={`${j.name}: ${on ? t("ส่งแล้ว", "Submitted", "ပို့ပြီး") : t("ยังไม่ส่ง", "Pending", "မပို့ရသေး")}`} className="flex items-center">
            <span
              className={cx("block rounded-full transition-all duration-500", on ? "bg-mint" : "bg-night-3 ring-1 ring-line")}
              style={{ width: size, height: size, boxShadow: on ? "0 0 12px 2px rgb(82 224 168 / 0.55)" : undefined }}
            />
            <span className="sr-only">
              {j.name} {on ? t("ส่งแล้ว", "Submitted", "ပို့ပြီး") : t("ยังไม่ส่ง", "Pending", "မပို့ရသေး")}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Misc ---------- */
export function Offline({ online }: { online: boolean }) {
  const { t } = useLanguage();
  if (online) return null;
  return (
    <div className="fixed inset-x-3 top-3 z-50 flex items-center gap-2 rounded-xl bg-ember px-4 py-2.5 text-sm font-medium text-night shadow-lg">
      <WifiOff className="size-4" /> {t("สัญญาณหลุด กำลังเชื่อมต่อใหม่…", "Connection lost. Reconnecting…", "လိုင်းပြတ်သွားသည်။ ပြန်ချိတ်နေသည်…")}
    </div>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "ok"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cx(
        "rounded-xl px-4 py-3 text-[15px]",
        tone === "error" && "bg-ember/15 text-[#ffb3a8] ring-1 ring-ember/40",
        tone === "ok" && "bg-mint/12 text-mint ring-1 ring-mint/35",
        tone === "info" && "bg-sky/10 text-sky ring-1 ring-sky/30",
      )}
    >
      {children}
    </div>
  );
}

export function Loading({ label }: { label?: string }) {
  const { t } = useLanguage();
  return (
    <div className="grid min-h-[60dvh] place-items-center text-haze">
      <div className="flex flex-col items-center gap-3">
        <div className="bulb-string w-24" />
        <span className="text-sm">{label ?? t("กำลังโหลด…", "Loading…", "ဖွင့်နေသည်…")}</span>
      </div>
    </div>
  );
}

export function Title({ children, className }: { children: ReactNode; className?: string }) {
  return <h1 className={cx("font-display text-[clamp(1.6rem,6vw,2.4rem)] leading-tight text-amber [text-wrap:balance]", className)}>{children}</h1>;
}
