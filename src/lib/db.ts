import { changeLocalResults, type ResultCommand } from "./results";
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { demoSeed } from "./seed";

/**
 * Tiny table store. On Vercel it talks to Supabase with the service-role key
 * (server only). Without Supabase env vars it falls back to a JSON file in
 * .data/ so the whole app can be tried locally with no setup.
 */

export type Table = "content_translations" | "result_state" | "members" | "events" | "criteria" | "judges" | "teams" | "scores" | "submissions" | "stage_state";
type Row = Record<string, unknown>;
type Match = Record<string, unknown>;

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
export const usingSupabase = Boolean(url && serviceKey);

let sb: SupabaseClient | null = null;
function client() {
  if (!sb) sb = createClient(url!, serviceKey!, { auth: { persistSession: false } });
  return sb;
}

/* ---------- local JSON fallback ---------- */
const DATA_DIR = process.env.VERCEL_ENV === "preview" ? "/tmp/contest-preview" : path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");
type Mem = Record<Table, Row[]>;
const g = globalThis as unknown as { __contestMem?: Mem; __contestLoad?: Promise<Mem>; __contestWrite?: Promise<void> };

function mem(): Promise<Mem> {
  return g.__contestLoad ??= loadLocal();
}
async function loadLocal(): Promise<Mem> {
  try {
    g.__contestMem = JSON.parse(await fs.readFile(DATA_FILE, "utf8")) as Mem;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    g.__contestMem = { ...demoSeed(), content_translations: [], result_state: [{ id: 1, snapshot: null, history: [], step: 0 }] } as Mem;
    await persist();
  }
  g.__contestMem.content_translations ??= [];
  g.__contestMem.members ??= [];
  g.__contestMem.result_state ??= [{ id: 1, snapshot: null, history: [], step: 0 }];
  return g.__contestMem;
}
function persist() {
  const write = (g.__contestWrite ?? Promise.resolve()).then(writeLocal);
  g.__contestWrite = write.catch(() => {});
  return write;
}
async function writeLocal() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const temp = DATA_FILE + "." + randomUUID();
  await fs.writeFile(temp, JSON.stringify(g.__contestMem, null, 2));
  await fs.rename(temp, DATA_FILE);
}
const matches = (r: Row, m: Match) => Object.entries(m).every(([k, v]) => r[k] === v);

/* ---------- API ---------- */
export async function select<T>(table: Table, match: Match = {}): Promise<T[]> {
  if (usingSupabase) {
    let q = client().from(table).select("*");
    for (const [k, v] of Object.entries(match)) q = v === null ? q.is(k, null) : q.eq(k, v as string);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return data as T[];
  }
  return (await mem())[table].filter((r) => matches(r, match)).map((r) => ({ ...r })) as T[];
}

export async function one<T>(table: Table, match: Match): Promise<T | null> {
  return (await select<T>(table, match))[0] ?? null;
}

export async function insert<T>(table: Table, row: Row): Promise<T> {
  const full = { id: randomUUID(), ...row };
  if (table === "scores" || table === "submissions" || table === "members") delete (full as Row).id;
  if (usingSupabase) {
    const { data, error } = await client().from(table).insert(full).select().single();
    if (error) throw new Error(error.message);
    return data as T;
  }
  const m = await mem();
  m[table].push(full);
  await persist();
  return { ...full } as T;
}

export async function update(table: Table, match: Match, patch: Row) {
  if (usingSupabase) {
    let q = client().from(table).update(patch);
    for (const [k, v] of Object.entries(match)) q = q.eq(k, v as string);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return;
  }
  const m = await mem();
  m[table].forEach((r) => matches(r, match) && Object.assign(r, patch));
  await persist();
}

const KEY: Record<Table, string> = {
  content_translations: "source_hash", result_state: "id", members: "line_user_id", events: "id", criteria: "id", judges: "id", teams: "id",
  scores: "team_id", submissions: "team_id", stage_state: "id",
};

export async function remove(table: Table, match: Match) {
  if (usingSupabase) {
    let q = client().from(table).delete();
    const entries = Object.entries(match);
    // Supabase refuses a DELETE with no filter: "delete everything" needs an always-true one.
    if (!entries.length) q = q.not(KEY[table], "is", null);
    for (const [k, v] of entries) q = q.eq(k, v as string);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return;
  }
  const m = await mem();
  m[table] = m[table].filter((r) => !matches(r, match));
  await persist();
}

export async function upsert(table: Table, rows: Row[], keys: string[]) {
  if (!rows.length) return;
  if (usingSupabase) {
    const { error } = await client().from(table).upsert(rows, { onConflict: keys.join(",") });
    if (error) throw new Error(error.message);
    return;
  }
  const m = await mem();
  for (const row of rows) {
    const hit = m[table].find((r) => keys.every((k) => r[k] === row[k]));
    if (hit) Object.assign(hit, row);
    else m[table].push({ ...row });
  }
  await persist();
}

/** Saves a judge draft or commits it together with its submission marker. */
export async function saveJudgeScores(teamId: string, judgeId: string, values: Record<string, number>, submit: boolean) {
  if (usingSupabase) {
    const { error } = await client().rpc("submit_team_scores", {
      p_team_id: teamId, p_judge_id: judgeId, p_values: values, p_submit: submit,
    });
    if (error) throw new Error(error.message);
    return;
  }
  const m = await mem();
  const stage = m.stage_state.find((r) => r.id === 1);
  if (!stage || stage.phase !== "scoring" || stage.current_team_id !== teamId) throw new Error("ทีมนี้ปิดรับคะแนนแล้ว");
  if (m.submissions.some((r) => r.team_id === teamId && r.judge_id === judgeId)) throw new Error("ส่งคะแนนทีมนี้ไปแล้ว");
  if (!m.teams.some(t => t.id === teamId && t.status === "approved") || !m.judges.some(j => j.id === judgeId)) throw Error("ไม่พบทีมหรือกรรมการ");
  const criteria = m.criteria;
  if (submit && !criteria.length) throw Error("ยังไม่มีเกณฑ์");
  for (const c of criteria) {
    const raw = values[c.id as string];
    if (raw === undefined) { if (submit) throw new Error(`ยังไม่ได้ให้คะแนน "${c.name}"`); continue; }
    if (!Number.isFinite(raw) || raw < 0 || raw > Number(c.max_score)) throw new Error(`คะแนน "${c.name}" ไม่ถูกต้อง`);
  }
  for (const c of criteria) {
    const raw = values[c.id as string];
    if (raw === undefined) continue;
    const row = { team_id: teamId, judge_id: judgeId, criterion_id: c.id, value: Math.round(raw * 2) / 2 };
    const old = m.scores.find((s) => s.team_id === teamId && s.judge_id === judgeId && s.criterion_id === c.id);
    if (old) Object.assign(old, row); else m.scores.push(row);
  }
  if (submit) m.submissions.push({ team_id: teamId, judge_id: judgeId, submitted_at: new Date().toISOString() });
  await persist();
}

/** Bumps the stage pulse so every live screen refetches. */
export async function pulse(patch: Row = {}) {
  const s = await one<{ pulse: number }>("stage_state", { id: 1 });
  await update("stage_state", { id: 1 }, { ...patch, pulse: (s?.pulse ?? 0) + 1 });
}

/* ---------- images ---------- */
export async function uploadImage(file: File, folder: string): Promise<string> {
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const name = `${folder}/${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  const buf = Buffer.from(await file.arrayBuffer());
  if (usingSupabase) {
    const { error } = await client().storage.from("media").upload(name, buf, { contentType: file.type, upsert: false });
    if (error) throw new Error(error.message);
    return client().storage.from("media").getPublicUrl(name).data.publicUrl;
  }
  const dir = path.join(process.cwd(), "public", "uploads", folder);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(process.cwd(), "public", "uploads", name), buf);
  return `/uploads/${name}`;
}

export async function changeResults(command: ResultCommand) {
  if (usingSupabase) {
    const { error } = await client().rpc("change_contest_results", { cmd: command });
    if (error) throw Error(error.message);
    return;
  }
  changeLocalResults(await mem() as unknown as Parameters<typeof changeLocalResults>[0], command);
  await persist();
}

export type TranslationRow = {source_hash: string; lang: "en" | "my" | "th"; translation: string};

export async function readTranslations(hashes: string[]): Promise<TranslationRow[]> {
  if (!hashes.length) return [];
  if (!usingSupabase) {
    const ids = new Set(hashes);
    return (await mem()).content_translations.filter(r => ids.has(String(r.source_hash))) as TranslationRow[];
  }
  const rows: TranslationRow[] = [];
  for (let i = 0; i < hashes.length; i += 60) {
    const {data, error} = await client().from("content_translations").select("source_hash,lang,translation").in("source_hash", hashes.slice(i, i + 60));
    if (error) throw Error(error.message);
    rows.push(...data as TranslationRow[]);
  }
  return rows;
}

// An automatic translation arriving late must never replace an admin correction.
export async function writeTranslations(rows: TranslationRow[], manual = false) {
  if (!rows.length) return;
  if (usingSupabase) {
    const {error} = await client().from("content_translations").upsert(rows, {
      onConflict: "source_hash,lang", ignoreDuplicates: !manual,
    });
    if (error) throw Error(error.message);
    return;
  }
  const store = (await mem()).content_translations;
  for (const row of rows) {
    const current = store.find(r => r.source_hash === row.source_hash && r.lang === row.lang);
    if (!current) store.push({...row});
    else if (manual) Object.assign(current, row);
  }
  await persist();
}
