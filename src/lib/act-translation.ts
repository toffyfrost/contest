import "server-only";
import { createHash } from "node:crypto";
import { one, pulse, readTranslations, writeTranslations, type TranslationRow } from "./db";
import { canTranslate, translateLine } from "./free-translate";
import type { Team } from "./types";

const targets = ["th", "en"] as const;
const fields = [["act_title", "title"], ["act_desc", "description"]] as const;
const digest = (text: string) => createHash("sha256").update("my-act-v1\0").update(text).digest("hex");
type Act = Pick<Team, "act_title" | "act_desc">;
const source = (text: string) => text.trim();
const eligible = (text: string) => canTranslate(text, "my") && Buffer.byteLength(text) <= 1500;

export async function readActTranslations<T extends Act>(teams: T[]) {
  const ids = new Set<string>();
  for (const team of teams) for (const [field] of fields) {
    const text = source(team[field]);
    if (eligible(text)) ids.add(digest(text));
  }
  const found = new Map<string, string>();
  try {
    for (const row of await readTranslations([...ids])) found.set(row.source_hash + row.lang, row.translation);
  } catch {
    return teams;
  }
  return teams.map(team => {
    const translations: Partial<Record<"th" | "en", { title?: string; description?: string }>> = {};
    for (const lang of targets) for (const [field, key] of fields) {
      const value = found.get(digest(source(team[field])) + lang);
      if (value) (translations[lang] ??= {})[key] = value;
    }
    return Object.keys(translations).length ? { ...team, act_translations: translations } : team;
  });
}

export async function fillActTranslations(id: string) {
  try {
    const team = await one<Team>("teams", { id, status: "approved" });
    if (!team) return;
    const values = [...new Set(fields.map(([field]) => source(team[field])).filter(eligible))];
    const found = new Set((await readTranslations(values.map(digest))).map(row => row.source_hash + row.lang));
    const tasks = values.flatMap(text => targets.flatMap(lang => found.has(digest(text) + lang) ? [] : [{ text, lang }]));
    const translated = await Promise.all(tasks.map(async ({ text, lang }) => {
      const translation = await translateLine(text, lang, "my");
      return translation ? { source_hash: digest(text), lang, translation } : null;
    }));
    const rows = translated.filter((row): row is NonNullable<typeof row> => row !== null);
    if (!rows.length) return;
    await writeTranslations(rows satisfies TranslationRow[]);
    await pulse();
  } catch {
    console.warn("Contest act translation pending. Retry from admin.");
  }
}
