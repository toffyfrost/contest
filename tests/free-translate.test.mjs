import test from "node:test";
import assert from "node:assert/strict";
import { canTranslate, translateLine } from "../src/lib/free-translate.ts";

function reply(translatedText, fields = {}) {
  return Response.json({ responseStatus: 200, responseData: { translatedText }, ...fields });
}

test("filters contact information before any request", async t => {
  const fetch = t.mock.method(globalThis, "fetch", () => reply("Hello"));
  for (const text of [" ", "Hello", "โทร ๐๘๑-๒๓๔-๕๖๗๘", "โทร ၀၈၁၂၃၄၅၆၇၈",
    "โทร +66 (81) 234 5678", "ถาม user@example.org", "ไป example.com",
    "ดู https://localhost", "ติดต่อ LINE ID: test", "ไลน์ abc", "เพิ่ม @abc"]) {
    assert.equal(canTranslate(text), false);
    assert.equal(await translateLine(text, "en"), null);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("uses anonymous Thai language pair and decodes entities", async t => {
  const fetch = t.mock.method(globalThis, "fetch", () => reply("Tea &amp; &#39;coffee&#x27;"));
  assert.equal(await translateLine("ชาและกาแฟ", "en"), "Tea & 'coffee'");
  const [url, options] = fetch.mock.calls[0].arguments;
  assert.equal(url.origin, "https://api.mymemory.translated.net");
  assert.deepEqual(Object.fromEntries(url.searchParams), { q: "ชาและกาแฟ", langpair: "th|en" });
  assert.equal(options.cache, "no-store");
  assert.ok(options.signal instanceof AbortSignal);
  fetch.mock.mockImplementation(() => reply("ရက် ၁၂"));
  assert.equal(await translateLine("วันที่ ๑๒", "my"), "ရက် ၁၂");
  assert.equal(fetch.mock.calls[1].arguments[0].searchParams.get("langpair"), "th|my");
});

test("fails closed on bad responses, quota, changed numbers and network errors", async t => {
  const fetch = t.mock.method(globalThis, "fetch", () => {});
  for (const response of [new Response("", {status:429}), new Response("bad"), Response.json({}),
    reply("Day 2", {quotaFinished:true}), reply("Day 2", {responseStatus:403}),
    reply("MYMEMORY WARNING 2"), reply("วันที่ 2"), reply("Day"), reply("Day 3"), reply(null)]) {
    fetch.mock.mockImplementation(() => response);
    assert.equal(await translateLine("วันที่ 2", "en"), null);
  }
  fetch.mock.mockImplementation(() => { throw new Error("timeout"); });
  assert.equal(await translateLine("วันที่ 2", "en"), null);
});

test("splits by UTF-8 bytes and shares one deadline", async t => {
  const fetch = t.mock.method(globalThis, "fetch", () => reply("Hello"));
  assert.equal(await translateLine("สวัสดี ".repeat(60), "en"), "Hello Hello Hello");
  const calls = fetch.mock.calls;
  for (const {arguments:[url, options]} of calls) {
    assert.ok(Buffer.byteLength(url.searchParams.get("q")) <= 500);
    assert.equal(options.signal, calls[0].arguments[1].signal);
  }
  assert.equal(await translateLine("สวัสดี ".repeat(100), "en"), null);
  assert.equal(fetch.mock.callCount(), 3);
});

test("translates eligible Burmese performance text into Thai and English", async t => {
  const fetch = t.mock.method(globalThis, "fetch", url => reply(
    url.searchParams.get("langpair") === "my|th" ? "การแสดงเต้นรำ" : "Dance performance"
  ));
  const title = "အကဖျော်ဖြေမှု";
  assert.equal(await translateLine(title, "th", "my"), "การแสดงเต้นรำ");
  assert.equal(await translateLine(title, "en", "my"), "Dance performance");
  assert.equal(await translateLine("အကဖျော်ဖြေမှု ၀၈၁၂၃၄၅၆၇၈", "en", "my"), null);
  assert.equal(await translateLine("အကဖျော်ဖြေမှု user@example.com", "th", "my"), null);
  assert.equal(fetch.mock.callCount(), 2);
});
