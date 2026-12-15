export type Language = "th" | "en" | "my";

export function languageOf(value?: string | null): Language | undefined {
  const code = value?.toLowerCase().split(/[-_]/)[0];
  return code === "th" || code === "en" || code === "my" ? code : undefined;
}

export function formatDate(iso: string | null | undefined, lang: Language) {
  if (!iso) return "";
  const date = new Date(iso.slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(date.getTime())) return iso;
  // Some LINE WebViews lack the Burmese Intl locale and silently return English.
  if (lang === "my") {
    const month = ["ဇန်နဝါရီ", "ဖေဖော်ဝါရီ", "မတ်", "ဧပြီ", "မေ", "ဇွန်", "ဇူလိုင်", "ဩဂုတ်", "စက်တင်ဘာ", "အောက်တိုဘာ", "နိုဝင်ဘာ", "ဒီဇင်ဘာ"][date.getUTCMonth()];
    return `${date.getUTCFullYear()} ခုနှစ် ${month} ${date.getUTCDate()} ရက်`;
  }
  return date.toLocaleDateString(lang === "th" ? "th-TH" : "en-GB",
    { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

// Reviewed translations for the original event. Additional public lines can come from the server.
const lines: Record<string, [string, string]> = {
  "ชิงช้าสวรรค์คอนเทสต์": ["Ferris Wheel Contest", "ချားရဟတ် ဖျော်ဖြေရေးပြိုင်ပွဲ"],
  "ประกวดการแสดงโชว์ ชิงเงินรางวัลรวม 6,000 บาท": ["Perform for a share of 6,000 baht in prizes", "စုစုပေါင်း ဆုငွေ ဘတ် 6,000 ရရှိရန် ပါဝင်ယှဉ်ပြိုင်ပါ"],
  'การประกวดการแสดงในงานเลี้ยงปีใหม่ของพนักงาน ธีม "งานวัดย้อนยุค"': ["Staff New Year’s party talent contest with a retro Thai temple fair theme", "ဝန်ထမ်းနှစ်သစ်ကူးပွဲတွင် ရှေးခေတ်ထိုင်းဘုရားပွဲပုံစံဖြင့် ဖျော်ဖြေယှဉ်ပြိုင်မည့် ပြိုင်ပွဲ"],
  "ลานกิจกรรม กลัฟเท็กซ์": ["Glovetex activity area", "Glovetex ပွဲကျင်းပရာကွင်း"],
  "ฝ่ายการตลาด": ["Marketing team", "စျေးကွက်ရှာဖွေရေးဌာန"],
  "ทีมละ 3 คนขึ้นไป": ["At least 3 members per team", "တစ်ဖွဲ့လျှင် အနည်းဆုံး 3 ဦး ပါဝင်ရမည်"],
  "แนวการแสดงอิสระในสไตล์งานวัดย้อนยุค": ["Any type of act that fits the retro Thai temple fair theme", "ရှေးခေတ်ထိုင်းဘုရားပွဲပုံစံနှင့် ကိုက်ညီသည့် မည်သည့်ဖျော်ဖြေမှုမဆို ရပါသည်"],
  "เวลาแสดงทีมละ 5–7 นาที": ["Each team performs for 5–7 minutes", "တစ်ဖွဲ့လျှင် 5–7 မိနစ် ဖျော်ဖြေရမည်"],
  "ส่งไฟล์เพลงให้ฝ่ายการตลาดภายใน 21 ธันวาคม 2569": ["Send your music file to Marketing by 21 December 2026", "သီချင်းဖိုင်ကို 2026 ခုနှစ် ဒီဇင်ဘာ 21 ရက် နောက်ဆုံးထား၍ စျေးကွက်ရှာဖွေရေးဌာနသို့ ပေးပို့ပါ"],
  "ผลการตัดสินของกรรมการถือเป็นที่สิ้นสุด": ["The judges’ decision is final", "ဒိုင်အဖွဲ့၏ ဆုံးဖြတ်ချက်သည် အပြီးသတ်ဖြစ်သည်"],
  "ชนะเลิศ 3,000 บาท": ["First prize · 3,000 baht", "ပထမဆု · ဘတ် 3,000"],
  "รองชนะเลิศอันดับ 1 2,000 บาท": ["Second prize · 2,000 baht", "ဒုတိယဆု · ဘတ် 2,000"],
  "รองชนะเลิศอันดับ 2 1,000 บาท": ["Third prize · 1,000 baht", "တတိယဆု · ဘတ် 1,000"],
  "ความสนุกสนานและเอ็นเตอร์เทน": ["Entertainment and audience engagement", "ပျော်ရွှင်မှုနှင့် ပရိသတ်ကို ဆွဲဆောင်နိုင်မှု"],
  "สร้างรอยยิ้ม เสียงหัวเราะ และความคึกคักให้ผู้ชม": ["Make the audience smile, laugh and feel excited", "ပရိသတ်များ ပြုံးရယ်ပြီး စိတ်လှုပ်ရှားပျော်ရွှင်စေမှု"],
  "จังหวะการแสดงน่าติดตาม ไม่น่าเบื่อ มีส่วนร่วมกับคนดู/กรรมการ": ["Keep the pace engaging and involve the audience and judges", "စိတ်ဝင်စားဖွယ် တင်ဆက်ပြီး ပရိသတ်နှင့် ဒိုင်များကို ပါဝင်လာစေမှု"],
  "ความมั่นใจและอินเนอร์ของนักแสดงบนเวที": ["Stage confidence and expression", "စင်ပေါ်တွင် ယုံကြည်မှုရှိပြီး ခံစားချက်ကို ပေါ်လွင်စွာ ဖော်ပြနိုင်မှု"],
  "ความพร้อมเพรียงและความคิดสร้างสรรค์": ["Coordination and creativity", "ညီညွတ်မှုနှင့် ဖန်တီးနိုင်စွမ်း"],
  "จังหวะการเต้น การร้อง หรือการรับ-ส่งมุกสอดคล้องกัน ซ้อมมาดี": ["Well-rehearsed timing in dance, singing or comedy", "အက၊ အဆို သို့မဟုတ် ဟာသအပြန်အလှန် တင်ဆက်ရာတွင် လေ့ကျင့်ထားပြီး အချိန်ကိုက်ညီမှု"],
  "ไอเดียการนำเสนอแปลกใหม่ น่าสนใจ มีลูกเล่นหรือการหักมุมที่คาดไม่ถึง": ["Fresh ideas, engaging details and unexpected twists", "ဆန်းသစ်သော စိတ်ကူးများ၊ စိတ်ဝင်စားဖွယ် တင်ဆက်မှုနှင့် မမျှော်လင့်ထားသော အလှည့်အပြောင်းများ"],
  "เครื่องแต่งกายและพร็อพตรงธีมงานวัด": ["Costumes and props that fit the temple fair theme", "ဘုရားပွဲပုံစံနှင့် လိုက်ဖက်သော ဝတ်စုံနှင့် ဇာတ်ခုံပစ္စည်းများ"],
  'การแต่งกายเข้ากับธีม "งานวัดย้อนยุค"': ["Costumes reflect a retro Thai temple fair", "ရှေးခေတ်ထိုင်းဘုရားပွဲပုံစံနှင့် လိုက်ဖက်သော ဝတ်စားဆင်ယင်မှု"],
  "การใช้อุปกรณ์ประกอบฉาก (Props) เสริมการแสดงได้อย่างสร้างสรรค์และปลอดภัย": ["Use props creatively and safely to enhance the act", "ဖျော်ဖြေမှု ပိုကောင်းစေရန် ဇာတ်ခုံပစ္စည်းများကို ဆန်းသစ်စွာ ဘေးကင်းစွာ အသုံးပြုမှု"],
  "การรักษาเวลาในการแสดง (5–7 นาที)": ["Timekeeping (5–7 minutes)", "သတ်မှတ်ချိန်အတိုင်း ဖျော်ဖြေမှု (5–7 မိနစ်)"],
  "แสดงจบภายในเวลาที่กำหนด": ["Finish within the allotted time", "သတ်မှတ်ချိန်အတွင်း အပြီးဖျော်ဖြေရမည်"],
};

export type TranslationItem = {source: string; en: string | null; my: string | null; blocked: boolean};
export type Dictionary = ReadonlyMap<string, TranslationItem>;
export function translateContent(value: string | null | undefined, lang: Language, dictionary?: Dictionary): string {
  if (!value || lang === "th") return value ?? "";
  return value.split(/\r?\n/).map(line => dictionary?.get(line.trim())?.[lang] ?? lines[line.trim()]?.[lang === "en" ? 0 : 1] ?? line).join("\n");
}

export function normalizeDigits(value: string) {
  return value.replace(/[၀-၉๐-๙]/g, digit => String(digit.charCodeAt(0) % 16));
}
