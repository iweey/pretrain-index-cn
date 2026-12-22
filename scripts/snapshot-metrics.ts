import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { ROOT_DIR } from "../src/schema.ts";

const REPO = "Sudhendra/pretrain-index";
const HF_DATASET = "Sudhendra/pretrain-index";
const ZENODO_CONCEPT_ID = "25500092";
const ZENODO_LATEST_ID = "25500093";

function ghApiJson<T>(endpoint: string): T | null {
  try {
    const out = execFileSync("gh", ["api", endpoint], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return JSON.parse(out) as T;
  } catch (err) {
    console.warn(`[warn] gh api ${endpoint} failed:`, err instanceof Error ? err.message : String(err));
    return null;
  }
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "pretrain-index-metrics/1.0 (+https://github.com/Sudhendra/pretrain-index)",
      },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function main() {
  const capturedAt = new Date().toISOString();
  const dateStamp = capturedAt.slice(0, 10);

  const [repo, views, clones, referrers, paths, hf, zenodo] = await Promise.all([
    Promise.resolve(ghApiJson<Record<string, unknown>>(`repos/${REPO}`)),
    Promise.resolve(ghApiJson<Record<string, unknown>>(`repos/${REPO}/traffic/views`)),
    Promise.resolve(ghApiJson<Record<string, unknown>>(`repos/${REPO}/traffic/clones`)),
    Promise.resolve(ghApiJson<unknown[]>(`repos/${REPO}/traffic/popular/referrers`)),
    Promise.resolve(ghApiJson<unknown[]>(`repos/${REPO}/traffic/popular/paths`)),
    fetchJson<Record<string, unknown>>(`https://huggingface.co/api/datasets/${HF_DATASET}`),
    fetchJson<Record<string, unknown>>(`https://zenodo.org/api/records/${ZENODO_LATEST_ID}`),
  ]);

  const snapshot = {
    captured_at: capturedAt,
    repo: REPO,
    github: {
      stars: repo?.stargazers_count ?? null,
      forks: repo?.forks_count ?? null,
      subscribers: repo?.subscribers_count ?? null,
      open_issues: repo?.open_issues_count ?? null,
      traffic_views_14d: views,
      traffic_clones_14d: clones,
      popular_referrers_14d: referrers,
      popular_paths_14d: paths,
    },
    huggingface: hf
      ? {
          id: hf.id,
          downloads_30d: hf.downloads ?? null,
          downloads_all_time: hf.downloadsAllTime ?? null,
          likes: hf.likes ?? null,
          last_modified: hf.lastModified ?? null,
        }
      : null,
    zenodo: zenodo
      ? {
          concept_doi: `10.5281/zenodo.${ZENODO_CONCEPT_ID}`,
          latest_record_id: ZENODO_LATEST_ID,
          stats: zenodo.stats ?? null,
        }
      : null,
  };

  const outDir = resolve(ROOT_DIR, ".metrics");
  mkdirSync(outDir, { recursive: true });
  const datedPath = resolve(outDir, `${dateStamp}.json`);
  const latestPath = resolve(outDir, "latest.json");
  const serialized = JSON.stringify(snapshot, null, 2) + "\n";
  writeFileSync(datedPath, serialized, "utf8");
  writeFileSync(latestPath, serialized, "utf8");

  const ghViews = (views as { count?: number; uniques?: number } | null) ?? {};
  const ghClones = (clones as { count?: number; uniques?: number } | null) ?? {};
  console.log(`Saved third-party adoption snapshot to ${datedPath}`);
  console.log(
    `  GitHub: ${snapshot.github.stars} stars | ${snapshot.github.forks} forks | ` +
      `14d views: ${ghViews.count ?? "?"} (${ghViews.uniques ?? "?"} uniques) | ` +
      `14d clones: ${ghClones.count ?? "?"} (${ghClones.uniques ?? "?"} uniques)`,
  );
  console.log(
    `  Hugging Face: ${snapshot.huggingface?.downloads_30d ?? "?"} downloads (30d), ${snapshot.huggingface?.likes ?? "?"} likes`,
  );
  console.log(`  Zenodo (${ZENODO_CONCEPT_ID}):`, snapshot.zenodo?.stats ?? "unavailable");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
