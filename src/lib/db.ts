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

export type Table = "members" | "events" | "criteria" | "judges" | "teams" | "scores" | "submissions" | "stage_state";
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
const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "db.json");
type Mem = Record<Table, Row[]>;
const g = globalThis as unknown as { __contestMem?: Mem };

async function mem(): Promise<Mem> {
  if (g.__contestMem) return g.__contestMem;
  try {
    g.__contestMem = JSON.parse(await fs.readFile(DATA_FILE, "utf8")) as Mem;
  } catch {
    g.__contestMem = demoSeed() as Mem;
    await persist();
  }
  g.__contestMem!.members ??= [];
  return g.__contestMem!;
}
async function persist() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(g.__contestMem, null, 2));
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
  members: "line_user_id", events: "id", criteria: "id", judges: "id", teams: "id",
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
