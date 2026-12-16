"use client";
import { useLanguage } from "@/lib/language";
import { useEffect, useState, useSyncExternalStore } from "react";
import { LogOut } from "lucide-react";
import { LineLoginRequired, restartLineLogin, lineFetch, postJson, readJson, useLive } from "@/lib/client";
import type { Criterion, EventInfo, Judge, Member, RankRow, StageState, Submission, Team } from "@/lib/types";
import { Button, Field, Input, Loading, Notice, Offline, Title, cx } from "@/components/ui";
import { StageTab } from "./stage-tab";
import { TeamsTab } from "./teams-tab";
import { JudgesTab } from "./judges-tab";
import { MembersTab } from "./members-tab";
import { CriteriaTab } from "./criteria-tab";
import { EventTab } from "./event-tab";
import { CostumeAdminPanel, type CostumeTab } from "./costume-panel";

export interface AdminData {
  translationItems: { source: string; en: string | null; my: string | null; blocked: boolean }[];
  event: EventInfo;
  criteria: Criterion[];
  judges: Judge[];
  teams: Team[];
  stage: StageState;
  rows: RankRow[];
  submissions: Submission[];
  history?: import("@/lib/types").ResultAudit[];
  usingSupabase: boolean;
  members: Member[];
}

let triedLine = false;

export type Act = (body: Record<string, unknown>) => Promise<boolean>;

type Activity = "wheel" | "fair-favorite";
const activityStorageKey = "contest-admin-activity";
const activityChangedEvent = "contest-admin-activity-changed";

function getActivitySnapshot(): Activity {
  if (typeof window === "undefined") return "wheel";
  if (new URLSearchParams(window.location.search).get("activity") === "fair-favorite") return "fair-favorite";
  return window.localStorage.getItem(activityStorageKey) === "fair-favorite" ? "fair-favorite" : "wheel";
}

function subscribeToActivity(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(activityChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(activityChangedEvent, onChange);
  };
}

export default function AdminPage() {
  const { t: tr, content } = useLanguage();
  const activity = useSyncExternalStore<Activity>(subscribeToActivity, getActivitySnapshot, () => "wheel");
  const TABS = [
    ["stage", tr("ควบคุมเวที", "Stage control", "စင်မြင့်ထိန်းချုပ်ရန်")],
    ["teams", tr("ทีม", "Teams", "အသင်းများ")],
    ["members", tr("สมาชิก/สิทธิ์", "Members & roles", "အဖွဲ့ဝင်နှင့် လုပ်ပိုင်ခွင့်")],
    ["judges", tr("กรรมการ", "Judges", "ဒိုင်များ")],
    ["criteria", tr("เกณฑ์คะแนน", "Criteria", "အမှတ်ပေးစံနှုန်း")],
    ["event", tr("ตั้งค่างาน", "Event settings", "ပွဲဆက်တင်များ")],
  ] as const;
  const FAIR_TABS = [
    ["costume-stage", tr("ควบคุมเวที", "Stage control", "စင်မြင့်ထိန်းချုပ်ရန်")],
    ["costume-contestants", tr("ผู้ประกวด", "Contestants", "ပြိုင်ပွဲဝင်များ")],
    ["judges", tr("กรรมการ", "Judges", "ဒိုင်များ")],
    ["costume-criteria", tr("เกณฑ์คะแนน", "Criteria", "အမှတ်ပေးစံနှုန်း")],
  ] as const;
  type TabId = (typeof TABS)[number][0] | (typeof FAIR_TABS)[number][0];
  const [tabSelection, setTabSelection] = useState<{ activity: Activity; tab: TabId }>({ activity: "wheel", tab: "stage" });
  const tab = tabSelection.activity === activity ? tabSelection.tab : activity === "wheel" ? "stage" : "costume-stage";
  const [toast, setToast] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const { data, error, online, refresh, setData } = useLive<AdminData | "login">(async () => {
    let res = await fetch("/api/admin", { cache: "no-store" });
    if (res.status === 401 && !triedLine) {
      // signed in to LINE as an admin member? exchange that for an admin session
      triedLine = true;
      const ok = await lineFetch("/api/admin/line", { method: "POST" }).then((r) => r.ok).catch(() => false);
      if (ok) res = await fetch("/api/admin", { cache: "no-store" });
    }
    if (res.status === 401) return "login";
    return readJson<AdminData>(res);
  }, 4000);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("activity") === "fair-favorite") {
      window.localStorage.setItem(activityStorageKey, "fair-favorite");
      window.history.replaceState(null, "", "/admin");
    }
  }, []);

  function setTab(next: TabId) {
    setTabSelection({ activity, tab: next });
  }

  function selectActivity(next: Activity) {
    window.localStorage.setItem(activityStorageKey, next);
    setTab(next === "wheel" ? "stage" : "costume-stage");
    window.dispatchEvent(new Event(activityChangedEvent));
  }

  if (error) return <main className="p-5"><Notice tone="error">{error}</Notice></main>;
  if (!data) return <Loading />;
  if (data === "login") return <Login onDone={refresh} />;

  const act: Act = async (body) => {
    try {
      await postJson("/api/admin", body);
      await refresh();
      return true;
    } catch (e) {
      if ((e as Error).message === "unauthorized") setData("login");
      setToast({ tone: "error", text: (e as Error).message });
      setTimeout(() => setToast(null), 5000);
      return false;
    }
  };
  const flash = (text: string) => {
    setToast({ tone: "ok", text });
    setTimeout(() => setToast(null), 2500);
  };

  const pending = data.teams.filter((t) => t.status === "pending").length;
  const visibleTabs = activity === "wheel" ? TABS : FAIR_TABS;

  return (
    <div className="min-h-dvh">
      <Offline online={online} />
      <header className="sticky top-0 z-20 border-b border-line bg-night/92 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-6">
          <div className="min-w-0 flex-1 py-2">
            <p className="text-[12px] text-dim">{tr("หลังบ้าน", "Admin panel", "စီမံရေးစာမျက်နှာ")}</p>
            <p className="truncate font-display text-lg text-amber">
              {activity === "wheel" ? content(data.event.name) : tr("ขวัญใจงานวัด", "Fair Favorite", "ပွဲတော်အချစ်တော်")}
            </p>
          </div>
          <Button
            size="sm"
            className="bg-transparent text-haze"
            onClick={async () => {
              await fetch("/api/admin/login", { method: "DELETE" });
              setData("login");
            }}
          >
            <LogOut className="size-4" /> {tr("ออก", "Sign out", "ထွက်ရန်")}
          </Button>
        </div>
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-1 px-4 pb-3 pt-2 sm:px-6" role="group" aria-label={tr("เลือกกิจกรรม", "Choose activity", "ပွဲရွေးချယ်ရန်")}>
          {([
            ["wheel", tr("ชิงช้าสวรรค์", "Ferris Wheel", "ချားရဟတ်")],
            ["fair-favorite", tr("ขวัญใจงานวัด", "Fair Favorite", "ပွဲတော်အချစ်တော်")],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={activity === id}
              onClick={() => selectActivity(id)}
              className={cx(
                "flex min-h-11 items-center justify-center rounded-2xl px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline",
                activity === id ? "bg-amber text-night shadow-[0_8px_24px_-12px_rgb(255_197_71/0.65)]" : "text-haze hover:bg-white/5 hover:text-cream",
              )}
            >
              {label}
            </button>
          ))}
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 sm:px-5" role="tablist">
          {visibleTabs.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cx(
                "relative h-11 shrink-0 px-3 text-[15px] font-semibold transition-colors",
                tab === id ? "text-cream" : "text-dim hover:text-haze",
              )}
            >
              {label}
              {id === "teams" && pending > 0 && (
                <span className="ml-1.5 rounded-full bg-rose px-1.5 py-0.5 text-[11px] text-night tabular">{pending}</span>
              )}
              {tab === id && <span className="absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-amber" />}
            </button>
          ))}
        </nav>
      </header>

      {!data.usingSupabase && (
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
          <Notice>{tr("โหมดทดลองในเครื่อง: ข้อมูลเก็บในไฟล์ .data/db.json (ยังไม่ได้เชื่อม Supabase)", "Local demo mode. Data is stored in .data/db.json. Supabase is disconnected.", "စက်တွင်းစမ်းသပ်မှု။ ဒေတာကို .data/db.json တွင် သိမ်းထားသည်။ Supabase မချိတ်ရသေးပါ။")}</Notice>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6">
        {activity === "wheel" ? <>
          {tab === "stage" && <StageTab d={data} act={act} />}
          {tab === "teams" && <TeamsTab d={data} act={act} />}
          {tab === "members" && <MembersTab d={data} act={act} />}
          {tab === "judges" && <JudgesTab d={data} act={act} flash={flash} />}
          {tab === "criteria" && <CriteriaTab d={data} act={act} flash={flash} />}
          {tab === "event" && <EventTab d={data} act={act} flash={flash} />}
        </> : tab === "judges" ? <JudgesTab d={data} act={act} flash={flash} /> : <CostumeAdminPanel tab={tab as CostumeTab} />}
      </main>

      {toast && (
        <div className="fixed inset-x-3 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rise">
          <Notice tone={toast.tone}>{toast.text}</Notice>
        </div>
      )}
    </div>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const { t: tr } = useLanguage();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [lineBusy, setLineBusy] = useState(false);

  async function signInWithLine() {
    setLineBusy(true);
    setErr(null);
    try {
      await readJson(await lineFetch("/api/admin/line", { method: "POST" }));
      setLineBusy(false);
      onDone();
    } catch (error) {
      if (error instanceof LineLoginRequired) {
        try {
          await restartLineLogin();
          return;
        } catch {
          setErr(tr("เปิดหน้าล็อกอิน LINE ไม่สำเร็จ", "Could not open LINE sign-in.", "LINE အကောင့်ဝင်ရန် ဖွင့်၍မရပါ။"));
        }
      } else {
        setErr(error instanceof Error ? error.message : String(error));
      }
    }
    setLineBusy(false);
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center px-5">
      <div className="bulb-string mb-8" aria-hidden />
      <Title>{tr("หลังบ้านแอดมิน", "Admin panel", "စီမံရေးစာမျက်နှာ")}</Title>
      <form
        className="mt-6 space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setErr(null);
          try {
            // via LINE when available, so this LINE account becomes an admin member
            await postJson("/api/admin/login", { password: pw }, Boolean(process.env.NEXT_PUBLIC_LIFF_ID));
            onDone();
          } catch (x) {
            setErr((x as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label={tr("รหัสผ่านแอดมิน", "Admin password", "စီမံသူစကားဝှက်")}>
          <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" autoFocus />
        </Field>
        {err && <Notice tone="error">{err}</Notice>}
        <Button tone="primary" size="lg" className="w-full" busy={busy} disabled={!pw}>
          {tr("เข้าสู่ระบบ", "Sign in", "ဝင်ရန်")}
        </Button>
      </form>
      {process.env.NEXT_PUBLIC_LIFF_ID && (
        <Button className="mt-3 w-full" busy={lineBusy} disabled={busy} onClick={signInWithLine}>
          {tr("เข้าสู่ระบบด้วย LINE", "Sign in with LINE", "LINE ဖြင့် အကောင့်ဝင်ရန်")}
        </Button>
      )}
    </main>
  );
}
