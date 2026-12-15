import type { PublicTeam } from "./types";
import type { Language } from "./translations";

export function performanceDisplay(team: PublicTeam | null, lang: Language) {
  const translated = lang === "my" ? undefined : team?.act_translations?.[lang];
  return {
    title: translated?.title || team?.act_title || "",
    description: translated?.description || team?.act_desc || "",
  };
}
