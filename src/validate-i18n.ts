import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { type ContentOverlay, containsCjk, loadZhOverlay, sha256Short } from "./i18n.ts";
import { validateCorpus } from "./parser.ts";
import { loadTaxonomy, ROOT_DIR } from "./schema.ts";

interface I18nIssue {
  kind: string;
  id: string;
  severity: "error" | "warning";
  message: string;
}

export function validateZhOverlay(rootDir: string = ROOT_DIR) {
  const taxonomy = loadTaxonomy();
  const { corpus } = validateCorpus(rootDir);
  const zh = loadZhOverlay(rootDir);
  const issues: I18nIssue[] = [];

  // 1. Validate taxonomy coverage
  const taxGroups: Array<[keyof typeof zh.taxonomy, Array<{ id: string }>]> = [
    ["pillars", taxonomy.pillars],
    ["categories", taxonomy.categories],
    ["modalities", taxonomy.modalities],
    ["optimization_axes", taxonomy.optimization_axes],
    ["scale_regimes", taxonomy.scale_regimes],
    ["scaling_verdicts", taxonomy.scaling_verdicts],
    ["evidence_tiers", taxonomy.evidence_tiers],
    ["blast_radius", taxonomy.blast_radius],
    ["edge_relations", taxonomy.edge_relations],
    ["symptoms", taxonomy.symptoms],
  ];
  for (const [group, items] of taxGroups) {
    const map = zh.taxonomy[group] ?? {};
    for (const item of items) {
      if (!map[item.id]) {
        issues.push({ kind: "taxonomy", id: `${group}.${item.id}`, severity: "error", message: "missing zh translation" });
      }
    }
  }

  // 2. Validate glossary
  if (zh.glossary.length < 100) {
    issues.push({
      kind: "glossary",
      id: "glossary.json",
      severity: "error",
      message: `expected >= 100 beginner glossary terms, got ${zh.glossary.length}`,
    });
  }
  const seenGlossary = new Set<string>();
  for (const g of zh.glossary) {
    if (!g.id || !g.term || !g.zh || !g.one_liner || !g.analogy || !g.why_matters) {
      issues.push({ kind: "glossary", id: g.id || g.term || "unknown", severity: "error", message: "incomplete glossary entry" });
    }
    if (seenGlossary.has(g.id)) {
      issues.push({ kind: "glossary", id: g.id, severity: "error", message: "duplicate glossary id" });
    }
    seenGlossary.add(g.id);
  }

  const checkEntry = (
    kind: string,
    id: string,
    relPath: string,
    enBody: string,
    overlay: ContentOverlay | undefined,
    expectedObsCount?: number,
  ) => {
    if (!overlay) {
      issues.push({ kind, id, severity: "error", message: `missing zh overlay for ${relPath}` });
      return;
    }
    const titleVal = overlay.name || overlay.title || "";
    if (!titleVal.trim()) {
      issues.push({ kind, id, severity: "error", message: "missing translated name/title" });
    }
    if (!overlay.summary?.trim() || !containsCjk(overlay.summary)) {
      issues.push({ kind, id, severity: "error", message: "summary missing or lacks Chinese characters" });
    }
    if (!overlay.body?.trim() || !containsCjk(overlay.body)) {
      issues.push({ kind, id, severity: "error", message: "body missing or lacks Chinese characters" });
    } else {
      // Check balanced code fences
      const fences = (overlay.body.match(/^```/gm) ?? []).length;
      if (fences % 2 !== 0) {
        issues.push({ kind, id, severity: "error", message: "unbalanced Markdown code fences in translated body" });
      }
      // Check non-truncated body (Chinese prose is more compact than English; < 18% of char length suggests truncation)
      if (enBody.length > 400 && overlay.body.length < enBody.length * 0.18) {
        issues.push({
          kind,
          id,
          severity: "error",
          message: `body suspiciously short (${overlay.body.length} vs EN ${enBody.length})`,
        });
      }
    }
    if (!overlay.ai_guide?.tldr?.trim() || !overlay.ai_guide?.pain_point?.trim() || !overlay.ai_guide?.when_to_care?.trim()) {
      issues.push({ kind, id, severity: "error", message: "incomplete ai_guide (requires tldr, pain_point, when_to_care)" });
    }
    if (typeof expectedObsCount === "number" && expectedObsCount > 0) {
      if (!Array.isArray(overlay.observations) || overlay.observations.length !== expectedObsCount) {
        issues.push({
          kind,
          id,
          severity: "error",
          message: `observations count mismatch (got ${overlay.observations?.length ?? 0}, expected ${expectedObsCount})`,
        });
      }
    }
    const fullPath = resolve(rootDir, relPath);
    if (existsSync(fullPath)) {
      const expectedSha = sha256Short(readFileSync(fullPath, "utf8"));
      if (overlay.source_sha && overlay.source_sha !== expectedSha) {
        issues.push({
          kind,
          id,
          severity: "warning",
          message: `source_sha drift (${overlay.source_sha} vs ${expectedSha})`,
        });
      }
    }
  };

  for (const t of corpus.techniques) {
    checkEntry("technique", t.meta.id, t.relPath, t.body, zh.techniques[t.meta.id], t.meta.observations.length);
  }
  for (const r of corpus.recipes) {
    checkEntry("recipe", r.meta.id, r.relPath, r.body, zh.recipes[r.meta.id]);
  }
  for (const p of corpus.playbooks) {
    checkEntry("playbook", p.meta.id, p.relPath, p.body, zh.playbooks[p.meta.id]);
  }
  for (const op of corpus.openProblems) {
    checkEntry("open_problem", op.meta.id, op.relPath, op.body, zh.openProblems[op.meta.id]);
  }
  for (const l of corpus.labs) {
    checkEntry("lab", l.meta.id, l.relPath, l.body, zh.labs[l.meta.id]);
  }
  for (const d of corpus.labDocs) {
    checkEntry("lab_doc", `${d.meta.lab}/${d.meta.id}`, d.relPath, d.body, zh.labDocs[`${d.meta.lab}/${d.meta.id}`]);
  }

  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");

  return {
    counts: {
      techniques: `${Object.keys(zh.techniques).length}/${corpus.techniques.length}`,
      recipes: `${Object.keys(zh.recipes).length}/${corpus.recipes.length}`,
      playbooks: `${Object.keys(zh.playbooks).length}/${corpus.playbooks.length}`,
      open_problems: `${Object.keys(zh.openProblems).length}/${corpus.openProblems.length}`,
      labs: `${Object.keys(zh.labs).length}/${corpus.labs.length}`,
      lab_docs: `${Object.keys(zh.labDocs).length}/${corpus.labDocs.length}`,
      glossary: zh.glossary.length,
    },
    errors,
    warnings,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const res = validateZhOverlay();
  console.log("zh-CN overlay coverage:", JSON.stringify(res.counts));
  for (const w of res.warnings.slice(0, 20)) {
    console.warn(`WARN  [${w.kind}] ${w.id}: ${w.message}`);
  }
  for (const e of res.errors.slice(0, 50)) {
    console.error(`ERROR [${e.kind}] ${e.id}: ${e.message}`);
  }
  if (res.errors.length > 50) {
    console.error(`... and ${res.errors.length - 50} more error(s).`);
  }
  if (res.errors.length > 0) {
    console.error(`FAILED — ${res.errors.length} error(s), ${res.warnings.length} warning(s).`);
    process.exit(1);
  }
  console.log(`OK — 0 errors, ${res.warnings.length} warning(s).`);
}
