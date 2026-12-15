import test from "node:test";
import assert from "node:assert/strict";
import { languageOf, formatDate, normalizeDigits, translateContent } from "../src/lib/translations.ts";
import { demoSeed } from "../src/lib/seed.ts";

test("language selection accepts regional variants and rejects unsupported codes", () => {
  assert.equal(languageOf("my-MM"), "my");
  assert.equal(languageOf("en_US"), "en");
  assert.equal(languageOf("th-TH"), "th");
  assert.equal(languageOf("de"), undefined);
});

test("local dates keep the day and use the correct calendar", () => {
  const date = "2026-12-24";
  assert.equal(formatDate(date, "my"), "2026 ခုနှစ် ဒီဇင်ဘာ 24 ရက်");
  assert.equal(formatDate(date, "en"), "24 December 2026");
  assert.match(formatDate(date, "th"), /24 ธันวาคม 2569/);
  assert.equal(formatDate(null, "my"), "");
});

test("both translations cover event, prizes, every rule and judging criterion", () => {
  const {events:[event],criteria} = demoSeed(false);
  for (const text of [event.name, event.tagline, event.description, event.contact, event.prizes, event.rules, ...criteria.flatMap(c => [c.name,c.description])]) {
    assert.equal(translateContent(text, "th"), text);
    for (const lang of ["my", "en"]) {
      const result = translateContent(text, lang);
      assert.doesNotMatch(result, /[ก-๙]/);
      assert.equal(result.split("\n").length, text.split("\n").length);
      if (lang === "my") assert.match(result, /[က-အ]/);
    }
  }
  assert.equal(translateContent("ชื่อทีมที่พนักงานกรอก", "my"), "ชื่อทีมที่พนักงานกรอก");
});

test("phone numbers typed on a Burmese or Thai keyboard retain leading zero", () => {
  assert.equal(normalizeDigits("၀၈၁-၂၃၄-၅၆၇၈"), "081-234-5678");
  assert.equal(normalizeDigits("๐๙๑๒๓๔๕๖๗๘"), "0912345678");
});

test("cached translations only apply to matching Thai lines and available languages", () => {
  const source = "เตรียมตัวหลังเวที";
  const map = new Map([[source, {source, en:"Get ready backstage", my:null, blocked:false}]]);
  assert.equal(translateContent(source, "th", map), source);
  assert.equal(translateContent(source, "my", map), source);
  assert.equal(translateContent(source+" 5 นาที", "en", map), source+" 5 นาที");
  assert.equal(translateContent(source+"\nทีมละ 3 คนขึ้นไป", "en", map), "Get ready backstage\nAt least 3 members per team");
});
