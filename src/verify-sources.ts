import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import { sep } from "node:path";
import { promisify } from "node:util";
import { validateCorpus } from "./parser.ts";
import { ROOT_DIR } from "./schema.ts";

const execFileAsync = promisify(execFile);

interface SourceRecord {
  url: string;
  arxivId?: string;
  citedTitles: Set<string>;
  files: Set<string>;
  archiveUrls: Set<string>;
}

function canonicalizeUrl(raw: string): string {
  try {
    const u = new URL(raw);
    u.hash = "";
    const arxivMatch = u.pathname.match(/^\/(?:abs|pdf)\/(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?$/);
    if (u.hostname.endsWith("arxiv.org") && arxivMatch) {
      return `https://arxiv.org/abs/${arxivMatch[1]}`;
    }
    return u.toString().replace(/\/$/, "");
  } catch {
    return raw.trim();
  }
}

function extractArxivId(url: string): string | undefined {
  const m = url.match(/^https?:\/\/arxiv\.org\/abs\/(\d{4}\.\d{4,5})$/);
  return m ? m[1] : undefined;
}

const STOP = new Set([
  "the", "and", "for", "with", "from", "that", "this", "via", "using", "into", "over", "towards",
  "toward", "large", "language", "model", "models", "neural", "learning", "training", "pretraining",
  "pre", "scaling", "technical", "report", "paper", "card", "system", "arxiv", "al", "et",
]);

function normTokens(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2 && !STOP.has(w)),
  );
}

function bestTitleOverlap(realTitle: string, citedTitles: string[]): { score: number; bestCited: string } {
  const realToks = normTokens(realTitle);
  let bestScore = 0;
  let bestCited = citedTitles[0] ?? "";
  for (const cited of citedTitles) {
    const citedToks = normTokens(cited);
    if (citedToks.size === 0 || realToks.size === 0) continue;
    let hits = 0;
    for (const t of citedToks) {
      if (realToks.has(t)) hits++;
    }
    const denom = Math.min(citedToks.size, realToks.size);
    const score = hits / denom;
    if (score > bestScore) {
      bestScore = score;
      bestCited = cited;
    }
  }
  return { score: bestScore, bestCited };
}

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchArxivSingle(id: string): Promise<{ status: number | "ERR"; title: string | null }> {
  const url = `https://arxiv.org/abs/${id}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "pretrain-index-verifier/0.4 (+https://github.com/Sudhendra/pretrain-index)" },
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 429 || res.status >= 500) {
        await sleep(1500 * (attempt + 1));
        continue;
      }
      if (res.status === 404) return { status: 404, title: null };
      const html = await res.text();
      if (html.includes("Article identifier not recognized") || html.includes("not found")) {
        const cit = html.match(/<meta name="citation_title" content="([^"]+)"/)?.[1];
        if (!cit) return { status: res.status, title: null };
      }
      const citTitle = html.match(/<meta name="citation_title" content="([^"]+)"/)?.[1];
      if (citTitle) return { status: res.status, title: decodeHtml(citTitle) };
      const pageTitle = html.match(/<title>([\s\S]*?)<\/title>/)?.[1];
      return { status: res.status, title: pageTitle ? decodeHtml(pageTitle.replace(/^\[[^\]]+\]\s*/, "")) : null };
    } catch {
      if (attempt < 2) await sleep(1000 * (attempt + 1));
    }
  }
  return { status: "ERR", title: null };
}

function extractDoi(url: string): string | undefined {
  const m1 = url.match(/^https?:\/\/(?:dx\.)?doi\.org\/(10\.\d{4,9}\/\S+)$/i);
  if (m1) return m1[1];
  const m2 = url.match(/^https?:\/\/(?:www\.)?biorxiv\.org\/content\/(10\.\d{4,9}\/[^/?#]+?)(?:v\d+)?$/i);
  if (m2) return m2[1];
  return undefined;
}

async function checkViaCurl(url: string): Promise<{ status: number | "ERR"; note?: string }> {
  try {
    const { stdout } = await execFileAsync(
      "curl",
      ["-sS", "-L", "--http2", "--max-time", "15", "-o", "/dev/null", "-w", "%{http_code}", url],
      { timeout: 17000 },
    );
    const code = Number.parseInt(stdout.trim(), 10);
    if (Number.isFinite(code) && code >= 100) {
      return { status: code, note: "verified-via-curl-http2" };
    }
    return { status: "ERR", note: `curl returned status ${stdout.trim() || "000"}` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { status: "ERR", note: msg };
  }
}

async function runPool<T, R>(items: T[], concurrency: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(workers);
  return results;
}

async function checkNonArxivUrl(url: string): Promise<{ status: number | "ERR"; note?: string }> {
  const doi = extractDoi(url);
  if (doi) {
    try {
      const r = await fetch(`https://doi.org/api/handles/${encodeURIComponent(doi)}`, {
        signal: AbortSignal.timeout(10000),
      });
      if (r.ok) {
        const j = (await r.json()) as { responseCode?: number };
        if (j.responseCode === 1) return { status: 200, note: "verified-via-doi-handle-api" };
        return { status: 404, note: `doi-responseCode=${j.responseCode}` };
      }
    } catch {
      // fall through to direct HTTP check
    }
  }
  const browserHeaders = {
    "User-Agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
  };
  const verifierHeaders = {
    "User-Agent": "pretrain-index-verifier/0.5 (+https://github.com/Sudhendra/pretrain-index)",
    Accept: "*/*",
  };
  let lastErr: string | undefined;
  let lastStatus: number | "ERR" = "ERR";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      let res: Response | null = null;
      if (attempt === 0) {
        try {
          res = await fetch(url, {
            method: "HEAD",
            redirect: "follow",
            headers: browserHeaders,
            signal: AbortSignal.timeout(6000),
          });
        } catch {
          res = null;
        }
        if (!res || res.status === 405 || res.status === 403 || res.status === 400 || res.status === 501) {
          res = await fetch(url, {
            method: "GET",
            redirect: "follow",
            headers: browserHeaders,
            signal: AbortSignal.timeout(12000),
          });
          try {
            await res.body?.cancel();
          } catch {}
        }
      } else {
        res = await fetch(url, {
          method: "GET",
          redirect: "follow",
          headers: verifierHeaders,
          signal: AbortSignal.timeout(12000),
        });
        try {
          await res.body?.cancel();
        } catch {}
      }
      if (res.status === 400) {
        const target = url.endsWith("/") ? url : `${url}/`;
        const retry = await fetch(target, {
          method: "GET",
          redirect: "follow",
          headers: { "User-Agent": "Mozilla/5.0" },
          signal: AbortSignal.timeout(12000),
        });
        try {
          await retry.body?.cancel();
        } catch {}
        res = retry;
      }
      lastStatus = res.status;
      if (res.status >= 500 && attempt < 1) {
        await sleep(1500);
        continue;
      }
      return { status: res.status };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : String(err);
      lastStatus = "ERR";
      if (attempt < 1) await sleep(1500);
    }
  }
  if (lastStatus === "ERR") {
    const curlRes = await checkViaCurl(url);
    if (typeof curlRes.status === "number") return curlRes;
    return { status: "ERR", note: lastErr ?? curlRes.note };
  }
  return { status: lastStatus, note: lastErr };
}

async function main() {
  const outPathArgIdx = process.argv.indexOf("--out");
  const outPath = outPathArgIdx !== -1 ? process.argv[outPathArgIdx + 1] : undefined;
  const filesArgIdx = process.argv.indexOf("--files");
  const strictTitles = process.argv.includes("--strict-titles");
  const fileFilter =
    filesArgIdx !== -1 && process.argv[filesArgIdx + 1]
      ? new Set(
          process.argv[filesArgIdx + 1]
            .split(/[,\n]/)
            .map((s) => s.trim().replaceAll(sep, "/").replace(/^\.\//, ""))
            .filter(Boolean),
        )
      : null;
  const { corpus } = validateCorpus(ROOT_DIR);

  const sources = new Map<string, SourceRecord>();
  const add = (rawUrl: string, title: string, relPath: string, rawArchiveUrl?: string) => {
    if (fileFilter && !fileFilter.has(relPath)) return;
    const url = canonicalizeUrl(rawUrl);
    let rec = sources.get(url);
    if (!rec) {
      rec = { url, arxivId: extractArxivId(url), citedTitles: new Set(), files: new Set(), archiveUrls: new Set() };
      sources.set(url, rec);
    }
    if (title.trim()) rec.citedTitles.add(title.trim());
    rec.files.add(relPath);
    if (rawArchiveUrl) {
      const archiveUrl = canonicalizeUrl(rawArchiveUrl);
      rec.archiveUrls.add(archiveUrl);
      add(archiveUrl, `${title} (archive)`, relPath);
    }
  };

  for (const t of corpus.techniques) {
    for (const s of t.meta.sources) {
      add(s.url, s.title, t.relPath, s.archive_url);
    }
    for (const o of t.meta.observations) add(o.source_url, o.source_label, t.relPath);
  }
  for (const r of corpus.recipes) {
    for (const s of r.meta.sources) {
      add(s.url, s.title, r.relPath, s.archive_url);
    }
  }
  for (const l of corpus.labs) {
    for (const s of l.meta.sources) {
      add(s.url, s.title, l.relPath, s.archive_url);
    }
  }
  for (const d of corpus.labDocs) {
    for (const s of d.meta.sources) {
      add(s.url, s.title, d.relPath, s.archive_url);
    }
  }

  if (fileFilter && sources.size === 0) {
    console.log(`No sources found in ${fileFilter.size} scoped file(s) — skipping live check.`);
    process.exit(0);
  }

  const arxivRecs = [...sources.values()].filter((s) => s.arxivId);
  const webRecs = [...sources.values()].filter((s) => !s.arxivId);

  console.log(`Auditing ${sources.size} canonical sources (${arxivRecs.length} arXiv + ${webRecs.length} non-arXiv)...`);

  const arxivMissing: Array<{ url: string; arxivId: string; cited: string[]; files: string[] }> = [];
  const arxivMismatch: Array<{
    url: string;
    arxivId: string;
    realTitle: string;
    bestCited: string;
    score: number;
    cited: string[];
    files: string[];
  }> = [];
  let arxivOk = 0;

  const ARXIV_CONCURRENCY = 12;
  for (let i = 0; i < arxivRecs.length; i += ARXIV_CONCURRENCY) {
    const chunk = arxivRecs.slice(i, i + ARXIV_CONCURRENCY);
    if (i % 96 === 0) console.log(`  arXiv checked ${i}/${arxivRecs.length}...`);
    const results = await Promise.all(chunk.map((rec) => fetchArxivSingle(rec.arxivId!)));
    for (let j = 0; j < chunk.length; j++) {
      const rec = chunk[j];
      const r = results[j];
      const cited = [...rec.citedTitles];
      const files = [...rec.files].sort();
      if (!r.title || r.status === 404) {
        arxivMissing.push({ url: rec.url, arxivId: rec.arxivId!, cited, files });
      } else {
        const { score, bestCited } = bestTitleOverlap(r.title, cited);
        if (score < 0.3) {
          arxivMismatch.push({ url: rec.url, arxivId: rec.arxivId!, realTitle: r.title, bestCited, score, cited, files });
        } else {
          arxivOk++;
        }
      }
    }
  }
  console.log(`  arXiv done: ${arxivOk} OK, ${arxivMissing.length} missing, ${arxivMismatch.length} low-overlap.`);

  const webBroken: Array<{ url: string; status: number | "ERR"; note?: string; cited: string[]; files: string[] }> = [];
  const webGated: Array<{ url: string; status: number | string; note?: string; cited: string[]; files: string[] }> = [];
  let webOk = 0;

  const CONCURRENCY = 20;
  console.log(`  Checking ${webRecs.length} non-arXiv URLs (concurrency=${CONCURRENCY})...`);
  const webResultsArr = await runPool(webRecs, CONCURRENCY, (rec) => checkNonArxivUrl(rec.url));
  const webResults = new Map<string, { status: number | "ERR"; note?: string }>();
  for (let i = 0; i < webRecs.length; i++) {
    webResults.set(webRecs[i].url, webResultsArr[i]);
  }
  for (let i = 0; i < webRecs.length; i++) {
    const rec = webRecs[i];
    const r = webResultsArr[i];
    if (typeof r.status === "number" && r.status >= 200 && r.status < 400) {
      webOk++;
    } else if (r.status === 403 || r.status === 429 || r.status === 999) {
      webGated.push({ url: rec.url, status: r.status, cited: [...rec.citedTitles], files: [...rec.files].sort() });
    } else {
      const isTimeout = r.status === "ERR" && /timeout|abort|timed out/i.test(r.note ?? "");
      const hasLiveArchive =
        isTimeout &&
        [...rec.archiveUrls].some((archiveUrl) => {
          const ar = webResults.get(archiveUrl);
          return ar && typeof ar.status === "number" && ar.status >= 200 && ar.status < 400;
        });
      if (hasLiveArchive) {
        webGated.push({
          url: rec.url,
          status: "TIMEOUT_ARCHIVED",
          note: "live timed out on CI; verified via archive_url",
          cited: [...rec.citedTitles],
          files: [...rec.files].sort(),
        });
      } else {
        webBroken.push({
          url: rec.url,
          status: r.status,
          note: r.note,
          cited: [...rec.citedTitles],
          files: [...rec.files].sort(),
        });
      }
    }
  }

  const report = {
    audited_at: new Date().toISOString(),
    totals: {
      total_sources: sources.size,
      arxiv_total: arxivRecs.length,
      arxiv_ok: arxivOk,
      arxiv_missing: arxivMissing.length,
      arxiv_low_title_overlap: arxivMismatch.length,
      web_total: webRecs.length,
      web_ok: webOk,
      web_gated_403_429: webGated.length,
      web_broken: webBroken.length,
    },
    arxiv_missing: arxivMissing,
    arxiv_low_title_overlap: arxivMismatch,
    web_broken: webBroken,
    web_gated: webGated,
  };

  if (outPath) {
    writeFileSync(outPath, JSON.stringify(report, null, 2));
  }

  console.log("\n=== CITATION AUDIT SUMMARY ===");
  console.log(JSON.stringify(report.totals, null, 2));

  if (arxivMissing.length) {
    console.log(`\n[FAIL] Missing arXiv IDs (${arxivMissing.length}):`);
    for (const x of arxivMissing) {
      console.log(`  - ${x.url} | cited="${x.cited.join(" / ")}" | files=${x.files.join(", ")}`);
    }
  }
  if (arxivMismatch.length) {
    console.log(`\n[CHECK] Low title overlap arXiv IDs (${arxivMismatch.length}):`);
    for (const x of arxivMismatch) {
      console.log(
        `  - ${x.url} (score=${x.score.toFixed(2)})\n      REAL : ${x.realTitle}\n      CITED: ${x.cited.join(" / ")}\n      FILES: ${x.files.join(", ")}`,
      );
    }
  }
  if (webBroken.length) {
    console.log(`\n[FAIL] Broken non-arXiv URLs (${webBroken.length}):`);
    for (const x of webBroken) {
      console.log(`  - [${x.status}] ${x.url}${x.note ? ` (${x.note})` : ""} | files=${x.files.join(", ")}`);
    }
  }
  if (webGated.length) {
    console.log(`\n[WARN] Bot-gated / 403 / 429 / CI-tarpitted URLs (${webGated.length}):`);
    for (const x of webGated) {
      console.log(`  - [${x.status}] ${x.url}${x.note ? ` (${x.note})` : ""} | files=${x.files.join(", ")}`);
    }
  }

  const hardFailures = arxivMissing.length + webBroken.length + (strictTitles ? arxivMismatch.length : 0);
  process.exit(hardFailures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
