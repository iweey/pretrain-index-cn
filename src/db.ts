import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { DB_PATH } from "./build.ts";
import {
  applyLabDocOverlay,
  applyLabOverlay,
  applyOpenProblemOverlay,
  applyPlaybookOverlay,
  applyRecipeOverlay,
  applyTechniqueOverlay,
  type ContentOverlay,
  containsCjk,
  type Lang,
  normalizeLang,
  tokenizeSearchQuery,
} from "./i18n.ts";
import type {
  LabDocFrontmatter,
  LabFrontmatter,
  OpenProblemFrontmatter,
  PlaybookFrontmatter,
  RecipeFrontmatter,
  TechniqueFrontmatter,
} from "./schema.ts";
import type { CatalogStore, SearchParams, TechniqueCard } from "./store.ts";

export type { SearchParams, TechniqueCard } from "./store.ts";

const TIER_RANK_SQL = `CASE t.evidence_tier
  WHEN 'T1_replicated_ablation' THEN 1
  WHEN 'T2_single_ablation' THEN 2
  WHEN 'T3_production_adopted' THEN 3
  WHEN 'T4_practitioner_lore' THEN 4
  ELSE 5 END`;

function sanitizeFtsQuery(raw: string): string {
  const tokens = raw
    .trim()
    .replace(/["'()*^:{}[\]]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 0 && !["AND", "OR", "NOT", "NEAR"].includes(w.toUpperCase()));
  if (tokens.length === 0) return "";
  return tokens.map((t) => `"${t}"*`).join(" ");
}

function rowToCard(row: { metadata: string }, overlay?: ContentOverlay | null): TechniqueCard {
  const m = JSON.parse(row.metadata) as TechniqueFrontmatter;
  const localized = overlay ? applyTechniqueOverlay(m, "", overlay) : null;
  const eff = localized ? localized.meta : m;
  return {
    id: eff.id,
    name: eff.name,
    ...(localized?.name_en && localized.name_en !== eff.name ? { name_en: localized.name_en } : {}),
    category: eff.category,
    era: eff.era,
    summary: eff.summary,
    ...(localized?.ai_guide ? { ai_guide: localized.ai_guide } : {}),
    evidence_tier: eff.evidence_tier,
    scaling_verdict: eff.scaling_verdict,
    blast_radius: eff.blast_radius ?? "unspecified",
    modalities: eff.modalities,
    optimizes: eff.optimizes,
    trades_off: eff.trades_off,
    scale_regimes: eff.scale_regimes,
    symptoms_addressed: eff.symptoms_addressed,
    observation_count: eff.observations.length,
    edges: eff.edges,
  };
}

export class CatalogDB implements CatalogStore {
  private db: DatabaseSync;

  constructor(dbPath: string = DB_PATH) {
    if (!existsSync(dbPath)) {
      throw new Error(`Catalog database not found at ${dbPath}. Run "npm run build" first.`);
    }
    this.db = new DatabaseSync(dbPath, { readOnly: true });
  }

  close() {
    this.db.close();
  }

  private getOverlay(kind: string, id: string, lang?: Lang): ContentOverlay | null {
    if (normalizeLang(lang) !== "zh") return null;
    const row = this.db
      .prepare(`SELECT payload FROM translations WHERE kind = ? AND id = ? AND lang = 'zh'`)
      .get(kind, id) as { payload: string } | undefined;
    return row ? (JSON.parse(row.payload) as ContentOverlay) : null;
  }

  private getOverlayMap(kind: string, lang?: Lang): Map<string, ContentOverlay> {
    const map = new Map<string, ContentOverlay>();
    if (normalizeLang(lang) !== "zh") return map;
    const rows = this.db
      .prepare(`SELECT id, payload FROM translations WHERE kind = ? AND lang = 'zh'`)
      .all(kind) as Array<{ id: string; payload: string }>;
    for (const r of rows) {
      map.set(r.id, JSON.parse(r.payload) as ContentOverlay);
    }
    return map;
  }

  searchTechniques(params: SearchParams): { total: number; items: TechniqueCard[] } {
    const lang = normalizeLang(params.lang);
    const joins: string[] = [];
    const where: string[] = [];
    const bind: Array<string | number> = [];

    const rawQ = params.q?.trim() ?? "";
    const isCjkQuery = rawQ.length > 0 && containsCjk(rawQ);
    const cjkTokens = isCjkQuery ? tokenizeSearchQuery(rawQ) : [];
    const ftsQuery = !isCjkQuery && rawQ ? sanitizeFtsQuery(rawQ) : "";

    let cjkScoreExpr = "";
    const cjkScoreBind: string[] = [];

    if (isCjkQuery && cjkTokens.length > 0) {
      joins.push("JOIN technique_search_text st ON st.id = t.id");
      const scoreParts: string[] = [];
      for (const tok of cjkTokens) {
        const like = `%${tok}%`;
        where.push("(st.name_text LIKE ? OR st.summary_text LIKE ? OR st.tags_text LIKE ? OR st.body_text LIKE ?)");
        bind.push(like, like, like, like);
        scoreParts.push(
          "(CASE WHEN st.name_text LIKE ? THEN 10 ELSE 0 END + CASE WHEN st.summary_text LIKE ? THEN 5 ELSE 0 END + CASE WHEN st.tags_text LIKE ? THEN 3 ELSE 0 END + CASE WHEN st.body_text LIKE ? THEN 1 ELSE 0 END)",
        );
        cjkScoreBind.push(like, like, like, like);
      }
      cjkScoreExpr = scoreParts.join(" + ");
    } else if (ftsQuery) {
      joins.push("JOIN technique_fts f ON f.id = t.id");
      where.push("technique_fts MATCH ?");
      bind.push(ftsQuery);
    }

    if (params.category) {
      where.push("(t.category = ? OR EXISTS (SELECT 1 FROM technique_tags tt WHERE tt.technique_id = t.id AND tt.kind = 'secondary_category' AND tt.tag = ?))");
      bind.push(params.category, params.category);
    }

    const tagFilters: Array<[string, string | undefined]> = [
      ["modality", params.modality],
      ["scale_regime", params.scale],
      ["axis", params.axis],
      ["symptom", params.symptom],
    ];
    for (const [kind, val] of tagFilters) {
      if (val) {
        if (kind === "modality") {
          where.push("EXISTS (SELECT 1 FROM technique_tags tt WHERE tt.technique_id = t.id AND tt.kind = 'modality' AND (tt.tag = ? OR tt.tag = 'modality-agnostic'))");
          bind.push(val);
        } else {
          where.push("EXISTS (SELECT 1 FROM technique_tags tt WHERE tt.technique_id = t.id AND tt.kind = ? AND tt.tag = ?)");
          bind.push(kind, val);
        }
      }
    }

    if (params.tier) {
      where.push("t.evidence_tier = ?");
      bind.push(params.tier);
    }
    if (params.verdict) {
      where.push("t.scaling_verdict = ?");
      bind.push(params.verdict);
    }
    if (params.blast_radius) {
      where.push("t.blast_radius = ?");
      bind.push(params.blast_radius);
    }
    if (typeof params.era_min === "number") {
      where.push("t.era >= ?");
      bind.push(params.era_min);
    }
    if (typeof params.era_max === "number") {
      where.push("t.era <= ?");
      bind.push(params.era_max);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const joinSql = joins.join(" ");

    const hasQuery = Boolean(ftsQuery) || cjkTokens.length > 0;
    const sort = params.sort ?? (hasQuery ? "relevance" : "tier");
    let orderSql = `${TIER_RANK_SQL} ASC, t.era DESC, t.name ASC`;
    const orderBind: string[] = [];
    if (sort === "relevance" && ftsQuery) {
      orderSql = "bm25(technique_fts, 0.0, 10.0, 5.0, 3.0, 1.0) ASC, t.era DESC";
    } else if (sort === "relevance" && cjkScoreExpr) {
      orderSql = `(${cjkScoreExpr}) DESC, t.era DESC`;
      orderBind.push(...cjkScoreBind);
    } else if (sort === "newest") {
      orderSql = "t.era DESC, t.name ASC";
    } else if (sort === "oldest") {
      orderSql = "t.era ASC, t.name ASC";
    } else if (sort === "name") {
      orderSql = "t.name ASC";
    }

    const limit = Math.min(Math.max(params.limit ?? 50, 1), 1000);
    const offset = Math.max(params.offset ?? 0, 0);

    const countRow = this.db
      .prepare(`SELECT COUNT(*) as total FROM techniques t ${joinSql} ${whereSql}`)
      .get(...bind) as { total: number };

    const rows = this.db
      .prepare(`SELECT t.id, t.metadata FROM techniques t ${joinSql} ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`)
      .all(...bind, ...orderBind, limit, offset) as Array<{ id: string; metadata: string }>;

    const overlays = this.getOverlayMap("technique", lang);

    return {
      total: countRow.total,
      items: rows.map((r) => rowToCard(r, overlays.get(r.id))),
    };
  }

  getTechnique(id: string, lang?: Lang) {
    const effLang = normalizeLang(lang);
    const row = this.db
      .prepare(`SELECT rel_path, metadata, body FROM techniques WHERE id = ?`)
      .get(id) as { rel_path: string; metadata: string; body: string } | undefined;
    if (!row) return null;

    const rawMeta = JSON.parse(row.metadata) as TechniqueFrontmatter;
    const overlay = this.getOverlay("technique", id, effLang);
    const localized = applyTechniqueOverlay(rawMeta, row.body, overlay);
    const techOverlays = this.getOverlayMap("technique", effLang);
    const recipeOverlays = this.getOverlayMap("recipe", effLang);

    const outgoing = (
      this.db
        .prepare(
          `SELECT e.rel, e.dst_id as id, t.name, t.category, t.era, t.evidence_tier
           FROM edges e JOIN techniques t ON t.id = e.dst_id WHERE e.src_id = ?`,
        )
        .all(id) as Array<{ rel: string; id: string; name: string; category: string; era: number; evidence_tier: string }>
    ).map((e) => ({ ...e, name: techOverlays.get(e.id)?.name || e.name }));

    const incoming = (
      this.db
        .prepare(
          `SELECT e.rel, e.src_id as id, t.name, t.category, t.era, t.evidence_tier
           FROM edges e JOIN techniques t ON t.id = e.src_id WHERE e.dst_id = ?`,
        )
        .all(id) as Array<{ rel: string; id: string; name: string; category: string; era: number; evidence_tier: string }>
    ).map((e) => ({ ...e, name: techOverlays.get(e.id)?.name || e.name }));

    const recipes = (
      this.db
        .prepare(
          `SELECT r.id, r.name, r.year, r.scale_regime
           FROM recipe_techniques rt JOIN recipes r ON r.id = rt.recipe_id
           WHERE rt.technique_id = ? ORDER BY r.year DESC`,
        )
        .all(id) as Array<{ id: string; name: string; year: number; scale_regime: string }>
    ).map((r) => ({ ...r, name: recipeOverlays.get(r.id)?.name || r.name }));

    return {
      ...localized.meta,
      ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
      ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
      rel_path: row.rel_path,
      body: localized.body,
      neighborhood: { outgoing, incoming },
      used_in_recipes: recipes,
    };
  }

  checkStack(ids: string[], lang?: Lang) {
    const cleanIds = [...new Set(ids.map((s) => s.trim()).filter(Boolean))];
    const placeholders = cleanIds.map(() => "?").join(",");
    if (cleanIds.length === 0) {
      return {
        checked_ids: [],
        unknown_ids: [],
        conflicts: [],
        missing_prerequisites: [],
        active_synergies: [],
        scale_warnings: [],
      };
    }

    const foundRows = this.db
      .prepare(`SELECT id, name, scaling_verdict, evidence_tier, metadata FROM techniques WHERE id IN (${placeholders})`)
      .all(...cleanIds) as Array<{ id: string; name: string; scaling_verdict: string; evidence_tier: string; metadata: string }>;

    const foundMap = new Map(foundRows.map((r) => [r.id, r]));
    const unknownIds = cleanIds.filter((id) => !foundMap.has(id));
    const validIds = cleanIds.filter((id) => foundMap.has(id));
    const validSet = new Set(validIds);
    const techOverlays = this.getOverlayMap("technique", lang);

    const conflicts: Array<{ a: string; b: string; direction: string }> = [];
    const missingPrerequisites: Array<{ technique: string; requires: string; requires_name: string }> = [];
    const activeSynergies: Array<{ a: string; b: string }> = [];
    const scaleWarnings: Array<{ id: string; verdict: string; evidence_tier: string }> = [];

    if (validIds.length > 0) {
      const vp = validIds.map(() => "?").join(",");
      const edges = this.db
        .prepare(
          `SELECT e.src_id, e.rel, e.dst_id, t.name as dst_name
           FROM edges e JOIN techniques t ON t.id = e.dst_id
           WHERE e.src_id IN (${vp})
           ORDER BY e.src_id, e.rel, e.dst_id`,
        )
        .all(...validIds) as Array<{ src_id: string; rel: string; dst_id: string; dst_name: string }>;

      const seenPair = new Set<string>();
      for (const e of edges) {
        if (e.rel === "conflicts_with" && validSet.has(e.dst_id)) {
          const [a, b] = [e.src_id, e.dst_id].sort();
          const key = `${a}|${b}`;
          if (!seenPair.has(`c:${key}`)) {
            seenPair.add(`c:${key}`);
            conflicts.push({ a, b, direction: `${a} conflicts_with ${b}` });
          }
        } else if (e.rel === "requires" && !validSet.has(e.dst_id)) {
          missingPrerequisites.push({
            technique: e.src_id,
            requires: e.dst_id,
            requires_name: techOverlays.get(e.dst_id)?.name || e.dst_name,
          });
        } else if (e.rel === "synergizes_with" && validSet.has(e.dst_id)) {
          const [a, b] = [e.src_id, e.dst_id].sort();
          const key = `${a}|${b}`;
          if (!seenPair.has(`s:${key}`)) {
            seenPair.add(`s:${key}`);
            activeSynergies.push({ a, b });
          }
        }
      }
      conflicts.sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`));
      missingPrerequisites.sort((x, y) => `${x.technique}|${x.requires}`.localeCompare(`${y.technique}|${y.requires}`));
      activeSynergies.sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`));

      for (const id of validIds) {
        const row = foundMap.get(id)!;
        if (
          row.scaling_verdict === "small-scale-only" ||
          row.scaling_verdict === "untested-at-scale" ||
          row.evidence_tier === "T4_practitioner_lore" ||
          row.evidence_tier === "T5_hypothesis_untested"
        ) {
          scaleWarnings.push({ id: row.id, verdict: row.scaling_verdict, evidence_tier: row.evidence_tier });
        }
      }
    }

    return {
      checked_ids: validIds,
      unknown_ids: unknownIds,
      conflicts,
      missing_prerequisites: missingPrerequisites,
      active_synergies: activeSynergies,
      scale_warnings: scaleWarnings,
    };
  }

  traceLineage(id: string) {
    const root = this.db
      .prepare(`SELECT id, name, category, era, evidence_tier FROM techniques WHERE id = ?`)
      .get(id) as { id: string; name: string; category: string; era: number; evidence_tier: string } | undefined;
    if (!root) return null;

    const walk = (direction: "upstream" | "downstream") => {
      const visited = new Set<string>([id]);
      const nodes: Array<{ id: string; name: string; category: string; era: number; depth: number }> = [];
      const links: Array<{ src: string; dst: string; rel: "evolved_from" }> = [];
      const queue: Array<{ cur: string; depth: number }> = [{ cur: id, depth: 0 }];

      while (queue.length > 0) {
        const { cur, depth } = queue.shift()!;
        if (depth >= 8) continue;
        const rows =
          direction === "upstream"
            ? (this.db
                .prepare(
                  `SELECT e.dst_id as next_id, t.name, t.category, t.era
                   FROM edges e JOIN techniques t ON t.id = e.dst_id
                   WHERE e.src_id = ? AND e.rel = 'evolved_from'`,
                )
                .all(cur) as Array<{ next_id: string; name: string; category: string; era: number }>)
            : (this.db
                .prepare(
                  `SELECT e.src_id as next_id, t.name, t.category, t.era
                   FROM edges e JOIN techniques t ON t.id = e.src_id
                   WHERE e.dst_id = ? AND e.rel = 'evolved_from'`,
                )
                .all(cur) as Array<{ next_id: string; name: string; category: string; era: number }>);

        for (const r of rows) {
          links.push(
            direction === "upstream"
              ? { src: cur, dst: r.next_id, rel: "evolved_from" }
              : { src: r.next_id, dst: cur, rel: "evolved_from" },
          );
          if (!visited.has(r.next_id)) {
            visited.add(r.next_id);
            nodes.push({ id: r.next_id, name: r.name, category: r.category, era: r.era, depth: depth + 1 });
            queue.push({ cur: r.next_id, depth: depth + 1 });
          }
        }
      }
      return { nodes, links };
    };

    const upstream = walk("upstream");
    const downstream = walk("downstream");

    return {
      root,
      ancestors: upstream.nodes.sort((a, b) => a.era - b.era),
      descendants: downstream.nodes.sort((a, b) => a.era - b.era),
      links: [...upstream.links, ...downstream.links],
    };
  }

  diagnoseSymptom(symptom: string, scale?: string, lang?: Lang) {
    const interventions = this.searchTechniques({ symptom, scale, sort: "tier", limit: 50, lang }).items;
    const playbooks = this.db
      .prepare(
        `SELECT p.id, p.name, p.summary, p.metadata
         FROM playbooks p JOIN playbook_symptoms ps ON ps.playbook_id = p.id
         WHERE ps.symptom = ?`,
      )
      .all(symptom) as Array<{ id: string; name: string; summary: string; metadata: string }>;
    const pbOverlays = this.getOverlayMap("playbook", lang);

    return {
      symptom,
      scale: scale ?? "all",
      interventions,
      playbooks: playbooks.map((p) => {
        const meta = JSON.parse(p.metadata) as PlaybookFrontmatter;
        const localized = applyPlaybookOverlay(meta, "", pbOverlays.get(p.id));
        return localized.meta;
      }),
    };
  }

  listRecipes(lang?: Lang) {
    const rows = this.db
      .prepare(`SELECT id, metadata FROM recipes ORDER BY year DESC, name ASC`)
      .all() as Array<{ id: string; metadata: string }>;
    const overlays = this.getOverlayMap("recipe", lang);
    return rows.map((r) => {
      const meta = JSON.parse(r.metadata) as RecipeFrontmatter;
      const localized = applyRecipeOverlay(meta, "", overlays.get(r.id));
      return {
        ...localized.meta,
        ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
        ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
      };
    });
  }

  getRecipe(id: string, lang?: Lang) {
    const row = this.db
      .prepare(`SELECT metadata, body FROM recipes WHERE id = ?`)
      .get(id) as { metadata: string; body: string } | undefined;
    if (!row) return null;
    const rawMeta = JSON.parse(row.metadata) as RecipeFrontmatter;
    const localized = applyRecipeOverlay(rawMeta, row.body, this.getOverlay("recipe", id, lang));
    const stackCheck = this.checkStack(localized.meta.techniques, lang);
    return {
      ...localized.meta,
      ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
      ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
      body: localized.body,
      stack_check: stackCheck,
    };
  }

  diffRecipes(aId: string, bId: string, lang?: Lang) {
    const a = this.getRecipe(aId, lang);
    const b = this.getRecipe(bId, lang);
    if (!a || !b) return null;

    const setA = new Set(a.techniques);
    const setB = new Set(b.techniques);
    const shared = a.techniques.filter((t) => setB.has(t));
    const onlyInA = a.techniques.filter((t) => !setB.has(t));
    const onlyInB = b.techniques.filter((t) => !setA.has(t));

    // Find direct evolution links from A -> B
    const evolutions: Array<{ from: string; to: string }> = [];
    for (const tb of onlyInB) {
      const rows = this.db
        .prepare(`SELECT dst_id FROM edges WHERE src_id = ? AND rel = 'evolved_from'`)
        .all(tb) as Array<{ dst_id: string }>;
      for (const r of rows) {
        if (onlyInA.includes(r.dst_id)) {
          evolutions.push({ from: r.dst_id, to: tb });
        }
      }
    }

    return {
      recipe_a: { id: a.id, name: a.name, year: a.year, params_total: a.params_total, tokens: a.tokens },
      recipe_b: { id: b.id, name: b.name, year: b.year, params_total: b.params_total, tokens: b.tokens },
      shared,
      only_in_a: onlyInA,
      only_in_b: onlyInB,
      direct_evolutions: evolutions,
    };
  }

  listPlaybooks(lang?: Lang) {
    const rows = this.db
      .prepare(`SELECT id, metadata, body FROM playbooks ORDER BY name ASC`)
      .all() as Array<{ id: string; metadata: string; body: string }>;
    const overlays = this.getOverlayMap("playbook", lang);
    return rows.map((r) => {
      const meta = JSON.parse(r.metadata) as PlaybookFrontmatter;
      const localized = applyPlaybookOverlay(meta, r.body, overlays.get(r.id));
      return {
        ...localized.meta,
        ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
        ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
        body: localized.body,
      };
    });
  }

  getPlaybook(id: string, lang?: Lang) {
    const row = this.db
      .prepare(`SELECT metadata, body FROM playbooks WHERE id = ?`)
      .get(id) as { metadata: string; body: string } | undefined;
    if (!row) return null;
    const meta = JSON.parse(row.metadata) as PlaybookFrontmatter;
    const localized = applyPlaybookOverlay(meta, row.body, this.getOverlay("playbook", id, lang));
    return {
      ...localized.meta,
      ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
      ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
      body: localized.body,
    };
  }

  listOpenProblems(lang?: Lang) {
    const rows = this.db
      .prepare(`SELECT id, metadata, body FROM open_problems ORDER BY name ASC`)
      .all() as Array<{ id: string; metadata: string; body: string }>;
    const overlays = this.getOverlayMap("open_problem", lang);
    return rows.map((r) => {
      const meta = JSON.parse(r.metadata) as OpenProblemFrontmatter;
      const localized = applyOpenProblemOverlay(meta, r.body, overlays.get(r.id));
      return {
        ...localized.meta,
        ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
        ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
        body: localized.body,
      };
    });
  }

  listLabs(params?: { q?: string; accelerator?: string; openness?: string; lang?: Lang }) {
    const rows = this.db
      .prepare(
        `SELECT l.id, l.rel_path, l.metadata, l.body,
                (SELECT COUNT(*) FROM lab_docs d WHERE d.lab_id = l.id) as doc_count,
                (SELECT GROUP_CONCAT(d.title || ' ' || d.summary || ' ' || d.body, ' ') FROM lab_docs d WHERE d.lab_id = l.id) as docs_text
         FROM labs l ORDER BY l.name ASC`,
      )
      .all() as Array<{ id: string; rel_path: string; metadata: string; body: string; doc_count: number; docs_text: string | null }>;
    const q = params?.q?.trim().toLowerCase();
    const acc = params?.accelerator?.trim().toLowerCase();
    const open = params?.openness?.trim().toLowerCase();
    const zhOverlays = this.getOverlayMap("lab", "zh");
    const wantZh = normalizeLang(params?.lang) === "zh";

    return rows
      .map((r) => {
        const rawMeta = JSON.parse(r.metadata) as LabFrontmatter;
        const zhOv = zhOverlays.get(r.id);
        const localized = wantZh ? applyLabOverlay(rawMeta, r.body, zhOv) : { meta: rawMeta, body: r.body };
        return {
          ...localized.meta,
          ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
          ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
          rel_path: r.rel_path,
          doc_count: r.doc_count,
          _body: `${r.body}\n${r.docs_text ?? ""}\n${zhOv?.name ?? ""}\n${zhOv?.summary ?? ""}\n${zhOv?.body ?? ""}`,
        };
      })
      .filter((l) => {
        if (open && l.openness.toLowerCase() !== open) return false;
        if (acc) {
          const hwText = [
            ...l.primary_accelerators,
            ...l.interconnects,
            ...l.hardware_fleet.flatMap((h) => [h.cluster_or_fleet, h.accelerators, h.interconnect, ...h.frameworks]),
          ]
            .join(" ")
            .toLowerCase();
          if (!hwText.includes(acc)) return false;
        }
        if (q) {
          const hay = [
            l.id,
            l.name,
            l.name_en ?? "",
            l.region,
            l.summary,
            ...l.primary_accelerators,
            ...l.interconnects,
            ...l.flagship_models,
            ...l.signature_techniques,
            ...l.recipes,
            ...l.hardware_fleet.flatMap((h) => [h.cluster_or_fleet, h.accelerators, h.scale, h.interconnect, ...h.frameworks, ...h.models]),
            l._body,
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map(({ _body: _, ...rest }) => rest);
  }

  getLab(id: string, lang?: Lang) {
    const row = this.db
      .prepare(`SELECT rel_path, metadata, body FROM labs WHERE id = ?`)
      .get(id) as { rel_path: string; metadata: string; body: string } | undefined;
    if (!row) return null;
    const docs = this.db
      .prepare(`SELECT doc_id, rel_path, metadata, body FROM lab_docs WHERE lab_id = ? ORDER BY kind ASC, COALESCE(year, 0) DESC, title ASC`)
      .all(id) as Array<{ doc_id: string; rel_path: string; metadata: string; body: string }>;
    const rawMeta = JSON.parse(row.metadata) as LabFrontmatter;
    const localized = applyLabOverlay(rawMeta, row.body, this.getOverlay("lab", id, lang));
    const docOverlays = this.getOverlayMap("lab_doc", lang);
    return {
      ...localized.meta,
      ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
      ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
      rel_path: row.rel_path,
      body: localized.body,
      documents: docs.map((d) => {
        const dMeta = JSON.parse(d.metadata) as LabDocFrontmatter;
        const dLoc = applyLabDocOverlay(dMeta, d.body, docOverlays.get(`${id}/${d.doc_id}`));
        return {
          ...dLoc.meta,
          ...(dLoc.title_en && dLoc.title_en !== dLoc.meta.title ? { title_en: dLoc.title_en } : {}),
          ...(dLoc.ai_guide ? { ai_guide: dLoc.ai_guide } : {}),
          rel_path: d.rel_path,
          body: dLoc.body,
        };
      }),
    };
  }

  listSources(q?: string) {
    const mapRow = (row: {
      url: string;
      title: string;
      kind: string;
      host: string;
      technique_count: number;
      tech_ids_csv: string | null;
      recipe_ids_csv: string | null;
      lab_ids_csv: string | null;
    }) => ({
      url: row.url,
      title: row.title,
      kind: row.kind,
      host: row.host,
      technique_count: row.technique_count,
      technique_ids: row.tech_ids_csv ? row.tech_ids_csv.split(",").sort() : [],
      recipe_ids: row.recipe_ids_csv ? row.recipe_ids_csv.split(",").sort() : [],
      lab_ids: row.lab_ids_csv ? row.lab_ids_csv.split(",").sort() : [],
    });

    if (q && q.trim()) {
      const like = `%${q.trim()}%`;
      const rows = this.db
        .prepare(
          `SELECT s.id as url, s.title, s.kind, s.host,
                  COUNT(DISTINCT ts.technique_id) as technique_count,
                  GROUP_CONCAT(DISTINCT ts.technique_id) as tech_ids_csv,
                  GROUP_CONCAT(DISTINCT rs.recipe_id) as recipe_ids_csv,
                  GROUP_CONCAT(DISTINCT ls.lab_id) as lab_ids_csv
           FROM sources s
           LEFT JOIN technique_sources ts ON ts.source_id = s.id
           LEFT JOIN recipe_sources rs ON rs.source_id = s.id
           LEFT JOIN lab_sources ls ON ls.source_id = s.id
           WHERE s.title LIKE ? OR s.id LIKE ? OR s.host LIKE ? OR ts.technique_id LIKE ? OR rs.recipe_id LIKE ? OR ls.lab_id LIKE ?
           GROUP BY s.id ORDER BY technique_count DESC, s.title ASC LIMIT 2000`,
        )
        .all(like, like, like, like, like, like) as Parameters<typeof mapRow>[0][];
      return rows.map(mapRow);
    }
    const rows = this.db
      .prepare(
        `SELECT s.id as url, s.title, s.kind, s.host,
                COUNT(DISTINCT ts.technique_id) as technique_count,
                GROUP_CONCAT(DISTINCT ts.technique_id) as tech_ids_csv,
                GROUP_CONCAT(DISTINCT rs.recipe_id) as recipe_ids_csv,
                GROUP_CONCAT(DISTINCT ls.lab_id) as lab_ids_csv
         FROM sources s
         LEFT JOIN technique_sources ts ON ts.source_id = s.id
         LEFT JOIN recipe_sources rs ON rs.source_id = s.id
         LEFT JOIN lab_sources ls ON ls.source_id = s.id
         GROUP BY s.id ORDER BY technique_count DESC, s.title ASC LIMIT 2000`,
      )
      .all() as Parameters<typeof mapRow>[0][];
    return rows.map(mapRow);
  }
}
