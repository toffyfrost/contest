"use client";
import type { Dictionary, TranslationItem } from "./translations";

const empty: Dictionary = new Map();
let current = empty;
let previous = "[]";
const subscribers = new Set<() => void>();

export const dictionary = {
  snapshot: () => current,
  server: () => empty,
  subscribe(notify: () => void) {
    subscribers.add(notify);
    return () => { subscribers.delete(notify); };
  },
  receive(items: TranslationItem[]) {
    const next = JSON.stringify(items);
    if (next === previous) return;
    previous = next;
    current = new Map(items.map(item => [item.source, item]));
    subscribers.forEach(notify => notify());
  },
};
