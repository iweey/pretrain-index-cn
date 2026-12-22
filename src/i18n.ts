import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { relative, resolve } from "node:path";
import type {
  LabDocFrontmatter,
  LabFrontmatter,
  OpenProblemFrontmatter,
  PlaybookFrontmatter,
  RecipeFrontmatter,
  TechniqueFrontmatter,
} from "./schema.ts";
import { ROOT_DIR } from "./schema.ts";

export type Lang = "en" | "zh";

export interface AiGuide {
  tldr: string;
  pain_point: string;
  when_to_care: string;
}

export interface ObservationOverlay {
  source_label?: string;
  metric?: string;
  delta?: string;
  notes?: string;
}

export interface ContentOverlay {
  source_sha?: string;
  name?: string;
  title?: string;
  summary?: string;
  body?: string;
  ai_guide?: AiGuide;
  observations?: ObservationOverlay[];
}

export interface GlossaryEntry {
  id: string;
  term: string;
  zh: string;
  aliases?: string[];
  category: string;
  one_liner: string;
  analogy: string;
  why_matters: string;
}

export interface TaxonomyZhOverlay {
  pillars?: Record<string, { name: string; description?: string }>;
  categories?: Record<string, { name: string; description?: string }>;
  modalities?: Record<string, { name: string }>;
  optimization_axes?: Record<string, { name: string; description?: string }>;
  scale_regimes?: Record<string, { label: string; description?: string }>;
  scaling_verdicts?: Record<string, { label: string; description?: string }>;
  evidence_tiers?: Record<string, { name: string; description?: string }>;
  blast_radius?: Record<string, { label: string; description?: string }>;
  edge_relations?: Record<string, { label: string; description?: string }>;
  symptoms?: Record<string, { label: string }>;
}

export interface ZhOverlayBundle {
  taxonomy: TaxonomyZhOverlay;
  glossary: GlossaryEntry[];
  techniques: Record<string, ContentOverlay>;
  recipes: Record<string, ContentOverlay>;
  playbooks: Record<string, ContentOverlay>;
  openProblems: Record<string, ContentOverlay>;
  labs: Record<string, ContentOverlay>;
  labDocs: Record<string, ContentOverlay>;
}

export function normalizeLang(raw?: string | null): Lang {
  if (!raw) return "en";
  const lower = raw.trim().toLowerCase();
  return lower === "zh" || lower === "zh-cn" || lower === "zh_cn" ? "zh" : "en";
}

export function containsCjk(text: string): boolean {
  return /[\u3400-\u9fff\uf900-\ufaff]/.test(text);
}

export function tokenizeSearchQuery(raw: string): string[] {
  return raw
    .trim()
    .toLowerCase()
    .replace(/["'()*^:{}[\],，。！？、；：（）()]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0 && !["and", "or", "not", "near"].includes(w));
}

export function sha256Short(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex").slice(0, 16);
}

function readJsonIfExists<T>(filePath: string, fallback: T): T {
  if (!existsSync(filePath)) return fallback;
  return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

function walkJsonFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = resolve(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...walkJsonFiles(full));
    } else if (entry.endsWith(".json")) {
      results.push(full);
    }
  }
  return results.sort();
}

export function loadZhOverlay(rootDir: string = ROOT_DIR): ZhOverlayBundle {
  const baseDir = resolve(rootDir, "i18n/zh-CN");
  const taxonomy = readJsonIfExists<TaxonomyZhOverlay>(resolve(baseDir, "taxonomy.json"), {});
  const glossary = readJsonIfExists<GlossaryEntry[]>(resolve(baseDir, "glossary.json"), []);

  const techniques: Record<string, ContentOverlay> = {};
  for (const file of walkJsonFiles(resolve(baseDir, "techniques"))) {
    const id = file.split("/").pop()!.replace(/\.json$/, "");
    techniques[id] = JSON.parse(readFileSync(file, "utf8")) as ContentOverlay;
  }

  const recipes: Record<string, ContentOverlay> = {};
  for (const file of walkJsonFiles(resolve(baseDir, "recipes"))) {
    const id = file.split("/").pop()!.replace(/\.json$/, "");
    recipes[id] = JSON.parse(readFileSync(file, "utf8")) as ContentOverlay;
  }

  const playbooks: Record<string, ContentOverlay> = {};
  for (const file of walkJsonFiles(resolve(baseDir, "playbooks"))) {
    const id = file.split("/").pop()!.replace(/\.json$/, "");
    playbooks[id] = JSON.parse(readFileSync(file, "utf8")) as ContentOverlay;
  }

  const openProblems: Record<string, ContentOverlay> = {};
  for (const file of walkJsonFiles(resolve(baseDir, "open-problems"))) {
    const id = file.split("/").pop()!.replace(/\.json$/, "");
    openProblems[id] = JSON.parse(readFileSync(file, "utf8")) as ContentOverlay;
  }

  const labs: Record<string, ContentOverlay> = {};
  const labDocs: Record<string, ContentOverlay> = {};
  const labsDir = resolve(baseDir, "labs");
  for (const file of walkJsonFiles(labsDir)) {
    const rel = relative(labsDir, file).replace(/\\/g, "/");
    const parts = rel.split("/");
    const data = JSON.parse(readFileSync(file, "utf8")) as ContentOverlay;
    if (parts.length === 2 && parts[1] === "README.json") {
      labs[parts[0]] = data;
    } else if (parts.length >= 3) {
      const labId = parts[0];
      const docId = parts[parts.length - 1].replace(/\.json$/, "");
      labDocs[`${labId}/${docId}`] = data;
    }
  }

  return {
    taxonomy,
    glossary,
    techniques,
    recipes,
    playbooks,
    openProblems,
    labs,
    labDocs,
  };
}

export function applyTechniqueOverlay(
  meta: TechniqueFrontmatter,
  body: string,
  overlay?: ContentOverlay | null,
): { meta: TechniqueFrontmatter; body: string; name_en?: string; ai_guide?: AiGuide } {
  if (!overlay) return { meta, body };
  const observations = meta.observations.map((obs, idx) => {
    const ov = overlay.observations?.[idx];
    if (!ov) return obs;
    return {
      ...obs,
      source_label: ov.source_label || obs.source_label,
      metric: ov.metric || obs.metric,
      delta: ov.delta || obs.delta,
      notes: ov.notes !== undefined && ov.notes !== "" ? ov.notes : obs.notes,
    };
  });
  return {
    meta: {
      ...meta,
      name: overlay.name || meta.name,
      summary: overlay.summary || meta.summary,
      observations,
    },
    body: overlay.body || body,
    name_en: meta.name,
    ai_guide: overlay.ai_guide,
  };
}

export function applyRecipeOverlay(
  meta: RecipeFrontmatter,
  body: string,
  overlay?: ContentOverlay | null,
): { meta: RecipeFrontmatter; body: string; name_en?: string; ai_guide?: AiGuide } {
  if (!overlay) return { meta, body };
  return {
    meta: {
      ...meta,
      name: overlay.name || meta.name,
      summary: overlay.summary || meta.summary,
    },
    body: overlay.body || body,
    name_en: meta.name,
    ai_guide: overlay.ai_guide,
  };
}

export function applyPlaybookOverlay(
  meta: PlaybookFrontmatter,
  body: string,
  overlay?: ContentOverlay | null,
): { meta: PlaybookFrontmatter; body: string; name_en?: string; ai_guide?: AiGuide } {
  if (!overlay) return { meta, body };
  return {
    meta: {
      ...meta,
      name: overlay.name || meta.name,
      summary: overlay.summary || meta.summary,
    },
    body: overlay.body || body,
    name_en: meta.name,
    ai_guide: overlay.ai_guide,
  };
}

export function applyOpenProblemOverlay(
  meta: OpenProblemFrontmatter,
  body: string,
  overlay?: ContentOverlay | null,
): { meta: OpenProblemFrontmatter; body: string; name_en?: string; ai_guide?: AiGuide } {
  if (!overlay) return { meta, body };
  return {
    meta: {
      ...meta,
      name: overlay.name || meta.name,
      summary: overlay.summary || meta.summary,
    },
    body: overlay.body || body,
    name_en: meta.name,
    ai_guide: overlay.ai_guide,
  };
}

export function applyLabOverlay(
  meta: LabFrontmatter,
  body: string,
  overlay?: ContentOverlay | null,
): { meta: LabFrontmatter; body: string; name_en?: string; ai_guide?: AiGuide } {
  if (!overlay) return { meta, body };
  return {
    meta: {
      ...meta,
      name: overlay.name || meta.name,
      summary: overlay.summary || meta.summary,
    },
    body: overlay.body || body,
    name_en: meta.name,
    ai_guide: overlay.ai_guide,
  };
}

export function applyLabDocOverlay(
  meta: LabDocFrontmatter,
  body: string,
  overlay?: ContentOverlay | null,
): { meta: LabDocFrontmatter; body: string; title_en?: string; ai_guide?: AiGuide } {
  if (!overlay) return { meta, body };
  return {
    meta: {
      ...meta,
      title: overlay.title || overlay.name || meta.title,
      summary: overlay.summary || meta.summary,
    },
    body: overlay.body || body,
    title_en: meta.title,
    ai_guide: overlay.ai_guide,
  };
}
