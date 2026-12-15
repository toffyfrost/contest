import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("translation migration preserves corrected translations and prevents direct browser access", async () => {
  const db = new PGlite();
  try {
    const migration = await readFile(new URL("../supabase/migrations/202612150003_content_translations.sql", import.meta.url), "utf8");
    await db.exec("create role anon; create role authenticated; create role service_role bypassrls;");
    await db.exec(migration);
    await db.exec("set role service_role; insert into content_translations values (repeat('f',64),'en','Admin correction'); reset role;");
    await db.exec(migration);
    await db.exec("set role service_role; insert into content_translations values (repeat('f',64),'en','Late translation') on conflict (source_hash, lang) do nothing;");
    assert.equal((await db.query("select translation from content_translations")).rows[0].translation, "Admin correction");
    await db.exec("reset role; set role anon;");
    await assert.rejects(db.query("select * from content_translations"), /permission denied/);
  } finally { await db.close(); }
});
