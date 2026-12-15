"use client";

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { dictionary } from "./dictionary";
import { ChevronDown, Globe2 } from "lucide-react";
import { formatDate, languageOf, translateContent, type Language } from "./translations";

const choices = [["th", "ไทย"], ["my", "မြန်မာ"], ["en", "English"]] as const;
const key = "contest-language";
const changed = "contest-language-change";
let memory: Language | undefined;

function current(): Language {
  if (memory) return memory;
  try {
    const saved = languageOf(localStorage.getItem(key));
    if (saved) return saved;
  } catch { /* In private WebViews keep the preference for this session. */ }
  return languageOf(navigator.language) ?? "th";
}

function subscribe(listener: () => void) {
  function storage(e: StorageEvent) {
    if (e.key === key) { memory = undefined; listener(); }
  }
  window.addEventListener("storage", storage);
  window.addEventListener(changed, listener);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener(changed, listener);
  };
}

function select(lang: Language) {
  memory = lang;
  try { localStorage.setItem(key, lang); } catch {}
  window.dispatchEvent(new Event(changed));
}

const Locale = createContext<Language>("th");
export function useLanguage() {
  const lang = useContext(Locale);
  const entries = useSyncExternalStore(dictionary.subscribe, dictionary.snapshot, dictionary.server);
  return useMemo(() => ({
    lang,
    t: (th: string, en: string, my: string) => ({ th, en, my })[lang],
    date: (iso?: string | null) => formatDate(iso, lang),
    content: (value?: string | null) => translateContent(value, lang, entries),
  }), [lang, entries]);
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore(subscribe, current, () => "th" as Language);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = translateContent("ชิงช้าสวรรค์คอนเทสต์", lang);
  }, [lang]);
  return <Locale.Provider value={lang}>
    <div className="language-picker">
      <Globe2 size={16} aria-hidden />
      <select aria-label={{ th: "เลือกภาษา", my: "ဘာသာစကား ရွေးပါ", en: "Choose language" }[lang]}
        value={lang} onChange={event => {
          const language = languageOf(event.currentTarget.value);
          if (language) select(language);
        }}>
        {choices.map(([code, label]) => <option key={code} value={code} lang={code}>{label}</option>)}
      </select>
      <ChevronDown size={14} aria-hidden />
    </div>
    {children}
  </Locale.Provider>;
}
