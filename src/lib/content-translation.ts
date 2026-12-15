import "server-only";
import { createHash } from "node:crypto";
import { getCriteria, getEvent } from "./contest";
import { pulse, readTranslations, writeTranslations, type TranslationRow } from "./db";
import { canTranslate, translateLine } from "./free-translate";
import { translateContent, type TranslationItem } from "./translations";
import type { EventInfo, Criterion } from "./types";

const hash = (source: string) => createHash("sha256").update(source).digest("hex");
const targets = ["en", "my"] as const;

export async function translationItems(event: EventInfo, criteria: Criterion[]): Promise<TranslationItem[]> {
  // Explicit allowlist. Never include contact, roster, accounts, scores or private keys.
  const fields = [event.name, event.tagline, event.description, event.rules, event.venue, event.prizes,
    ...criteria.flatMap(c => [c.name, c.description])];
  const sources = new Set(fields.flatMap(text => (text ?? "").split(/\r?\n/).map(line => line.trim())));
  const items = new Map<string, TranslationItem>();
  for (const source of sources) {
    if (!/[ก-ฮ]/.test(source) || translateContent(source, "en") !== source) continue;
    items.set(hash(source), { source, en: null, my: null, blocked: !canTranslate(source) || Buffer.byteLength(source) > 1500 });
  }
  try {
    for (const row of await readTranslations([...items.keys()])) {
      const item = items.get(row.source_hash);
      if (item) item[row.lang] = row.translation;
    }
  } catch {
    console.warn("Contest translation cache unavailable");
  }
  return [...items.values()];
}

async function currentItems() {
  const [event, criteria] = await Promise.all([getEvent(), getCriteria()]);
  return translationItems(event, criteria);
}

export async function editTranslation(body: Record<string, unknown>) {
  const {source, en, my} = body;
  if (typeof source !== "string" || typeof en !== "string" || typeof my !== "string" ||
      [en,my].some(s => !s.trim() || s.length > 5000 || /[\r\n]/.test(s))) return false;
  if (!(await currentItems()).some(item => item.source === source)) return false;
  await writeTranslations(targets.map(lang => ({
    source_hash: hash(source), lang, translation: (lang === "en" ? en : my).trim(),
  })), true);
  return true;
}

// Called only after a successful admin write, never on audience requests.
export async function fillTranslations() {
  try {
    const items = await currentItems();
    const work = items.flatMap(item => item.blocked ? [] : targets.filter(lang => !item[lang])
      .map(lang => ({ source: item.source, lang })));
    const deadline = Date.now() + 19000;
    for (let i = 0; i < work.length && i < 60 && Date.now() < deadline; i += 4) {
      const results = await Promise.all(work.slice(i, i+4).map(async ({ source, lang }) => {
        const translation = await translateLine(source, lang);
        return translation ? { source_hash: hash(source), lang, translation } : null;
      }));
      const rows = results.filter((r): r is TranslationRow => r !== null);
      if (rows.length) await writeTranslations(rows);
    }
    if (work.length) await pulse();
  } catch {
    console.warn("Contest translation pending. Retry from admin.");
  }
}
