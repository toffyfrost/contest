"use client";
import { useState } from "react";
import { LogOut } from "lucide-react";
import { lineFetch, postJson, readJson, useLive } from "@/lib/client";
import type { Criterion, EventInfo, Judge, Member, RankRow, StageState, Submission, Team } from "@/lib/types";
import { Button, Field, Input, Loading, Notice, Offline, Title, cx } from "@/components/ui";
import { StageTab } from "./stage-tab";
import { TeamsTab } from "./teams-tab";
import { JudgesTab } from "./judges-tab";
import { MembersTab } from "./members-tab";
import { CriteriaTab } from "./criteria-tab";
import { EventTab } from "./event-tab";

export interface AdminData {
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

const TABS = [
  ["stage", "ควบคุมเวที"],
  ["teams", "ทีม"],
  ["members", "สมาชิก/สิทธิ์"],
  ["judges", "กรรมการ"],
  ["criteria", "เกณฑ์คะแนน"],
  ["event", "ตั้งค่างาน"],
] as const;
type TabId = (typeof TABS)[number][0];

export default function AdminPage() {
  const [tab, setTab] = useState<TabId>("stage");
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

  return (
    <div className="min-h-dvh">
      <Offline online={online} />
      <header className="sticky top-0 z-20 border-b border-line bg-night/92 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-6">
          <div className="min-w-0 flex-1 py-2">
            <p className="text-[12px] text-dim">หลังบ้าน</p>
            <p className="truncate font-display text-lg text-amber">{data.event.name}</p>
          </div>
          <Button
            size="sm"
            className="bg-transparent text-haze"
            onClick={async () => {
              await fetch("/api/admin/login", { method: "DELETE" });
              setData("login");
            }}
          >
            <LogOut className="size-4" /> ออก
          </Button>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 sm:px-5" role="tablist">
          {TABS.map(([id, label]) => (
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
          <Notice>โหมดทดลองในเครื่อง: ข้อมูลเก็บในไฟล์ .data/db.json (ยังไม่ได้เชื่อม Supabase)</Notice>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6">
        {tab === "stage" && <StageTab d={data} act={act} />}
        {tab === "teams" && <TeamsTab d={data} act={act} />}
        {tab === "members" && <MembersTab d={data} act={act} />}
        {tab === "judges" && <JudgesTab d={data} act={act} flash={flash} />}
        {tab === "criteria" && <CriteriaTab d={data} act={act} flash={flash} />}
        {tab === "event" && <EventTab d={data} act={act} flash={flash} />}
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
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center px-5">
      <div className="bulb-string mb-8" aria-hidden />
      <Title>หลังบ้านแอดมิน</Title>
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
        <Field label="รหัสผ่านแอดมิน">
          <Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" autoFocus />
        </Field>
        {err && <Notice tone="error">{err}</Notice>}
        <Button tone="primary" size="lg" className="w-full" busy={busy} disabled={!pw}>
          เข้าสู่ระบบ
        </Button>
      </form>
    </main>
  );
}
