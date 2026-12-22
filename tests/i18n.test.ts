import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { createApp } from "../src/api.ts";
import { buildCatalog, WORKER_BUNDLE_PATH } from "../src/build.ts";
import { CatalogDB } from "../src/db.ts";
import { containsCjk } from "../src/i18n.ts";
import { createBundleAssetProvider, MemoryCatalogStore, type WorkerBundle } from "../src/memory-store.ts";
import { createNodeAssetProvider } from "../src/node-assets.ts";

describe("bilingual zh-CN overlay, CJK search, and glossary API", () => {
  let db: CatalogDB;
  let memStore: MemoryCatalogStore;
  let bundle: WorkerBundle;

  before(() => {
    buildCatalog();
    db = new CatalogDB();
    bundle = JSON.parse(readFileSync(WORKER_BUNDLE_PATH, "utf8")) as WorkerBundle;
    memStore = new MemoryCatalogStore(bundle);
  });

  after(() => {
    db.close();
  });

  it("exposes /health, /api/v1/glossary.json, and manifest.i18n.zh on both stores", async () => {
    const apps = [
      { label: "node-sqlite", app: createApp(db, createNodeAssetProvider()) },
      { label: "worker-memory", app: createApp(memStore, createBundleAssetProvider(bundle)) },
    ];

    for (const { label, app } of apps) {
      const healthRes = await app.request("/health");
      assert.equal(healthRes.status, 200, `${label} /health`);
      const health = (await healthRes.json()) as { status: string };
      assert.equal(health.status, "ok");

      const manifestRes = await app.request("/api/v1/manifest.json");
      assert.equal(manifestRes.status, 200);
      const manifest = (await manifestRes.json()) as {
        i18n?: { supported_langs: string[]; zh?: { taxonomy?: { categories?: Record<string, { name: string }> } } };
      };
      assert.ok(manifest.i18n?.supported_langs.includes("zh"), `${label} manifest should list zh`);
      assert.ok(
        containsCjk(manifest.i18n?.zh?.taxonomy?.categories?.["attention-mechanisms"]?.name ?? ""),
        `${label} manifest should include Chinese taxonomy labels`,
      );

      const glossaryRes = await app.request("/api/v1/glossary.json");
      assert.equal(glossaryRes.status, 200, `${label} /api/v1/glossary.json`);
      const glossary = (await glossaryRes.json()) as { count: number; items: unknown[] };
      assert.ok(Array.isArray(glossary.items), `${label} glossary items should be an array`);
      assert.ok(glossary.items.length >= 100, `${label} glossary should have >= 100 terms`);
      assert.equal(glossary.count, glossary.items.length);

      const labJsRes = await app.request("/deep-lab.js");
      assert.equal(labJsRes.status, 200, `${label} /deep-lab.js`);
      assert.match(labJsRes.headers.get("content-type") ?? "", /javascript/, `${label} /deep-lab.js content-type`);
      const labJsText = await labJsRes.text();
      assert.ok(labJsText.includes("aux-loss-free-moe-balancing") && labJsText.includes("fp8-blockwise-training"), `${label} /deep-lab.js exports pilot labs`);
    }
  });

  it("supports lang=zh and lang=en switching across endpoints with SQLite/Memory parity", async () => {
    const apps = [
      { label: "node-sqlite", app: createApp(db, createNodeAssetProvider()) },
      { label: "worker-memory", app: createApp(memStore, createBundleAssetProvider(bundle)) },
    ];

    for (const { label, app } of apps) {
      const enRes = await app.request("/api/v1/techniques/qk-norm?lang=en");
      const zhRes = await app.request("/api/v1/techniques/qk-norm?lang=zh");
      assert.equal(enRes.status, 200, `${label} en qk-norm`);
      assert.equal(zhRes.status, 200, `${label} zh qk-norm`);

      const enData = (await enRes.json()) as { id: string; name: string; summary: string; body: string };
      const zhData = (await zhRes.json()) as {
        id: string;
        name: string;
        summary: string;
        body: string;
        ai_guide?: { tldr?: string; pain_point?: string; when_to_care?: string };
      };
      assert.equal(enData.id, "qk-norm");
      assert.equal(zhData.id, "qk-norm");
      assert.ok(containsCjk(zhData.name), `${label} zh qk-norm name should contain CJK`);
      assert.ok(containsCjk(zhData.summary), `${label} zh qk-norm summary should contain CJK`);
      assert.ok(containsCjk(zhData.body), `${label} zh qk-norm body should contain CJK`);
      assert.ok(containsCjk(zhData.ai_guide?.tldr ?? ""), `${label} zh qk-norm ai_guide.tldr should contain CJK`);
      assert.ok(containsCjk(zhData.ai_guide?.pain_point ?? ""), `${label} zh qk-norm ai_guide.pain_point should contain CJK`);
      assert.ok(containsCjk(zhData.ai_guide?.when_to_care ?? ""), `${label} zh qk-norm ai_guide.when_to_care should contain CJK`);

      // Verify recipe, playbook, open-problem, and lab Chinese overlays too
      const recipeRes = await app.request("/api/v1/recipes/deepseek-v4-stack?lang=zh");
      assert.equal(recipeRes.status, 200, `${label} recipe`);
      const recipePayload = (await recipeRes.json()) as { name: string; body: string; ai_guide?: { tldr?: string } };
      assert.ok(containsCjk(recipePayload.name), `${label} recipe name should contain CJK`);
      assert.ok(containsCjk(recipePayload.body), `${label} recipe body should contain CJK`);
      assert.ok(containsCjk(recipePayload.ai_guide?.tldr ?? ""), `${label} recipe ai_guide.tldr should contain CJK`);

      const pbRes = await app.request("/api/v1/playbooks?lang=zh");
      assert.equal(pbRes.status, 200, `${label} playbooks`);
      const pbPayload = (await pbRes.json()) as { items: Array<{ id: string; name: string; body: string; ai_guide?: { tldr?: string } }> };
      const pbItem = pbPayload.items.find((p) => p.id === "proxy-to-scale-hp-transfer");
      assert.ok(pbItem && containsCjk(pbItem.name) && containsCjk(pbItem.body) && containsCjk(pbItem.ai_guide?.tldr ?? ""), `${label} playbook zh overlay`);

      const opRes = await app.request("/api/v1/open-problems?lang=zh");
      assert.equal(opRes.status, 200, `${label} open-problems`);
      const opPayload = (await opRes.json()) as { items: Array<{ id: string; name: string; body: string; ai_guide?: { tldr?: string } }> };
      const opItem = opPayload.items.find((o) => o.id === "fp4-orthogonal-optimizer-co-design");
      assert.ok(opItem && containsCjk(opItem.name) && containsCjk(opItem.body) && containsCjk(opItem.ai_guide?.tldr ?? ""), `${label} open-problem zh overlay`);

      const labRes = await app.request("/api/v1/labs/deepseek?lang=zh");
      assert.equal(labRes.status, 200, `${label} lab`);
      const labPayload = (await labRes.json()) as { name: string; body: string; ai_guide?: { tldr?: string } };
      assert.ok(containsCjk(labPayload.name) && containsCjk(labPayload.body) && containsCjk(labPayload.ai_guide?.tldr ?? ""), `${label} lab zh overlay`);

      // Check CJK search runs without SQLite FTS errors and returns hits on both stores
      const cjkRes = await app.request("/api/v1/techniques?q=%E6%B3%A8%E6%84%8F%E5%8A%9B&lang=zh");
      assert.equal(cjkRes.status, 200, `${label} CJK search`);
      const cjkData = (await cjkRes.json()) as { total: number; items: unknown[] };
      assert.ok(cjkData.total > 0, `${label} CJK search for 注意力 should return hits`);
    }

    // Verify exact CJK search parity between CatalogDB and MemoryCatalogStore
    const dbCjk = db.searchTechniques({ q: "注意力", lang: "zh" });
    const memCjk = memStore.searchTechniques({ q: "注意力", lang: "zh" });
    assert.ok(dbCjk.total > 0, "CJK search for 注意力 should return hits");
    assert.equal(dbCjk.total, memCjk.total, "SQLite and MemoryCatalogStore CJK search totals must match");
  });
});
