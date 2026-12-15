const encoder = new TextEncoder();

function digits(value: string) {
  return value.replace(/[๐-๙၀-၉]/g, (digit) =>
    String(digit.charCodeAt(0) - (digit >= "၀" ? 0x1040 : 0xe50)),
  );
}

export function canTranslate(source: string, from: "th" | "my" = "th"): boolean {
  const text = digits(source.normalize("NFKC").replace(/[\u200b-\u200f\ufeff]/g, ""));
  return script(from).test(text)
    && !/(?:\d[\s().+\-/]*){8}/.test(text)
    && !/@|:\/\/|www\.|[a-z0-9-]+\.[a-z]{2,}\b/i.test(text)
    && !/(?:\bline\b|lineid|ไลน์|ไอดี|\bid\s*[:=])/i.test(text);
}

function chunks(text: string, from: "th" | "my") {
  if (encoder.encode(text).length > 1500) return null;
  const parts: string[] = [];
  let part = "";
  let size = 0;
  for (const { segment } of new Intl.Segmenter(from, { granularity: "word" }).segment(text)) {
    const bytes = encoder.encode(segment).length;
    if (bytes > 500) return null;
    if (size + bytes > 500) {
      if (parts.length === 2) return null;
      if (part.trim()) parts.push(part.trim());
      part = "";
      size = 0;
    }
    part += segment;
    size += bytes;
  }
  if (part.trim()) parts.push(part.trim());
  return parts;
}

const entities: Record<string, string> = {
  amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ",
};

function decode(value: string) {
  return value.replace(/&(amp|quot|apos|lt|gt|nbsp|#\d+|#[xX][\da-fA-F]+);/g,
    (_, key: string) => entities[key] ?? String.fromCodePoint(
      /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1)),
    )).trim();
}

function numbers(value: string) {
  return digits(value).match(/\d+/g)?.sort().join("|");
}

function script(lang: "th" | "my" | "en") {
  return { th: /[ก-ฮ]/, my: /[က-အ]/, en: /[a-z]/i }[lang];
}

export async function translateLine(source: string, target: "en" | "my" | "th", from: "th" | "my" = "th"): Promise<string | null> {
  if (!canTranslate(source, from)) return null;
  const parts = chunks(source.trim(), from);
  if (!parts?.length) return null;
  const signal = AbortSignal.timeout(4000);
  const result: string[] = [];
  try {
    for (const part of parts) {
      if (!script(from).test(part)) {
        result.push(part);
        continue;
      }
      const url = new URL("https://api.mymemory.translated.net/get");
      url.searchParams.set("q", part);
      url.searchParams.set("langpair", from + "|" + target);
      const response = await fetch(url, { cache: "no-store", redirect: "error", signal });
      if (!response.ok) return null;
      const body = await response.json();
      const raw = body?.responseData?.translatedText;
      if (String(body?.responseStatus) !== "200" || body.quotaFinished || typeof raw !== "string") return null;
      const text = decode(raw);
      if (/mymemory|quota exceeded|daily limit/i.test(text) || script(from).test(text)
        || !script(target).test(text)
        || numbers(part) !== numbers(text)) return null;
      result.push(text);
    }
    return result.join(" ");
  } catch {
    return null;
  }
}
