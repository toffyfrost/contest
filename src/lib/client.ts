"use client";
import { dictionary } from "./dictionary";
import { languageOf } from "./translations";
import { translateError } from "./errors";
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/* ---------------- LINE LIFF ---------------- */
const LIFF_ID = process.env.NEXT_PUBLIC_LIFF_ID;
type Liff = (typeof import("@line/liff"))["default"];
let liffReady: Promise<Liff> | undefined;
let navigating = false;
const attemptedKey = "contest-line-login-attempted";

function allowAutoLogin() {
  try {
    if (sessionStorage.getItem(attemptedKey)) return false;
    sessionStorage.setItem(attemptedKey, "1");
    return true;
  } catch {
    return false;
  }
}

function initializeLiff(id: string) {
  return liffReady ??= import("@line/liff").then(async ({ default: liff }) => {
    await liff.init({ liffId: id });
    return liff;
  }).catch(error => {
    liffReady = undefined;
    throw error;
  });
}

function returnUrl() {
  const url = new URL(window.location.href);
  if (url.searchParams.has("state") && url.pathname !== "/judge") url.searchParams.delete("code");
  for (const param of ["state", "liff.state", "liff.referrer", "error", "error_description"]) {
    url.searchParams.delete(param);
  }
  return url;
}

export async function restartLineLogin() {
  if (!LIFF_ID || navigating) return;
  const url = returnUrl();
  const liff = await initializeLiff(LIFF_ID);
  navigating = true;
  try {
    if (liff.isInClient()) {
      const destination = new URL("/" + LIFF_ID + url.pathname + url.search, "https://liff.line.me");
      window.location.assign(destination);
    } else {
      if (liff.isLoggedIn()) liff.logout();
      liff.login({ redirectUri: url.href });
    }
  } catch (error) {
    navigating = false;
    throw error;
  }
}

export class LineLoginRequired extends Error {
  constructor() { super(message("กรุณาเข้าสู่ระบบผ่าน LINE")); }
}

export async function initLine() {
  if (!LIFF_ID) {
    let mock = localStorage.getItem("mock-user");
    if (!mock) {
      mock = Math.random().toString(36).slice(2, 7);
      localStorage.setItem("mock-user", mock);
    }
    return { token: null, mock };
  }
  const liff = await initializeLiff(LIFF_ID).catch(() => { throw new LineLoginRequired(); });
  if (!liff.isLoggedIn() && !liff.isInClient() && !new URLSearchParams(window.location.search).has("error")) {
    if (!navigating) {
      if (!allowAutoLogin()) throw new LineLoginRequired();
      await restartLineLogin();
    }
    await new Promise<never>(() => {});
  }
  const token = liff.getIDToken();
  if (!token) throw new LineLoginRequired();
  try { sessionStorage.removeItem(attemptedKey); } catch {}
  return { token, mock: null };
}

export async function lineFetch(url: string, init: RequestInit = {}) {
  const { token, mock } = await initLine();
  const headers = new Headers(init.headers);
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (mock) headers.set("x-mock-user", mock);
  const response = await fetch(url, { ...init, headers, cache: "no-store" });
  if (response.status === 401 && url !== "/api/admin/login") throw new LineLoginRequired();
  return response;
}

export async function closeLiff() {
  if (!LIFF_ID) return;
  const liff = (await import("@line/liff")).default;
  if (liff.isInClient()) liff.closeWindow();
}

/* ---------------- JSON helpers ---------------- */
function message(text: string) {
  return translateError(text, languageOf(document.documentElement.lang) ?? "th");
}

export async function readJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({ error: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้" }));
  if (!res.ok) throw new Error(message((data as { error?: string }).error || `ผิดพลาด (${res.status})`));
  if (Array.isArray(data?.translationItems)) dictionary.receive(data.translationItems);
  return data as T;
}

export async function postJson<T = { ok: true }>(url: string, body: unknown, viaLine = false): Promise<T> {
  const init: RequestInit = { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
  return readJson<T>(await (viaLine ? lineFetch(url, init) : fetch(url, init)));
}

/* ---------------- Realtime pulse ---------------- */
let sb: SupabaseClient | null | undefined;
let liveChannelSequence = 0;
function browserSupabase() {
  if (sb !== undefined) return sb;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  sb = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  return sb;
}

/**
 * Loads data and reloads it whenever the stage pulse changes (Supabase realtime),
 * with a polling fallback so a flaky venue Wi-Fi still converges.
 */
export function useLive<T>(load: () => Promise<T>, pollMs = 5000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loginRequired, setLoginRequired] = useState(false);
  const [online, setOnline] = useState(true);
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++sequence.current;
    try {
      const next = await loadRef.current();
      if (request !== sequence.current) return;
      setLoginRequired(false);
      setData(next);
      setError(null);
      setOnline(true);
    } catch (e) {
      if (request !== sequence.current) return;
      setLoginRequired(e instanceof LineLoginRequired);
      const msg = (e as Error).message;
      if (/fetch|network|เชื่อมต่อ/i.test(msg)) setOnline(false);
      else setError(msg);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(refresh);
    const client = browserSupabase();
    // Multiple live screens can be mounted together (for example, the shared
    // admin page and its selected activity). Each needs its own channel topic.
    const channel = client
      ?.channel(`stage-${++liveChannelSequence}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "stage_state" }, () => refresh())
      .subscribe();
    const timer = setInterval(refresh, client ? pollMs * 2 : pollMs);
    const onFocus = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onFocus);
      if (channel) client?.removeChannel(channel);
    };
  }, [refresh, pollMs]);

  return { data, error, online, loginRequired, refresh, setData };
}

/* ---------------- Image upload ---------------- */
/** Downscales to max 1280px JPEG in the browser before upload (keeps free storage small). */
export async function shrinkImage(file: File, max = 1280): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error(message("กรุณาเลือกไฟล์รูปภาพ"));
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
}

export async function uploadPhoto(file: File, opts: { viaLine?: boolean; folder?: string } = {}) {
  const small = await shrinkImage(file);
  const form = new FormData();
  form.append("file", small);
  if (opts.folder) form.append("folder", opts.folder);
  const init: RequestInit = { method: "POST", body: form };
  const res = opts.viaLine ? await lineFetch("/api/upload", init) : await fetch("/api/upload", init);
  return (await readJson<{ url: string }>(res)).url;
}

/* ---------------- formatting ---------------- */
export const fmtScore = (n: number | null | undefined, d = 2) =>
  n === null || n === undefined ? "–" : n.toLocaleString("th-TH", { minimumFractionDigits: d, maximumFractionDigits: d });
