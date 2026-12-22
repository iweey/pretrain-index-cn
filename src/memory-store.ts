import {
  applyLabDocOverlay,
  applyLabOverlay,
  applyOpenProblemOverlay,
  applyPlaybookOverlay,
  applyRecipeOverlay,
  applyTechniqueOverlay,
  containsCjk,
  type ContentOverlay,
  type Lang,
  normalizeLang,
  type ZhOverlayBundle,
} from "./i18n.ts";
import type {
  LabDocFrontmatter,
  LabFrontmatter,
  OpenProblemFrontmatter,
  PlaybookFrontmatter,
  RecipeFrontmatter,
  TechniqueFrontmatter,
} from "./schema.ts";
import type { CatalogStore, SearchParams, StaticAssetProvider, TechniqueCard } from "./store.ts";

export interface WorkerBundle {
  techniques: Array<{
    rel_path: string;
    meta: TechniqueFrontmatter;
    body: string;
  }>;
  edges: Array<{ src: string; rel: "requires" | "synergizes_with" | "conflicts_with" | "evolved_from"; dst: string }>;
  recipes: Array<{ meta: RecipeFrontmatter; body: string }>;
  playbooks: Array<{ meta: PlaybookFrontmatter; body: string }>;
  openProblems: Array<{ meta: OpenProblemFrontmatter; body: string }>;
  labs: Array<{ rel_path: string; meta: LabFrontmatter; body: string }>;
  labDocs?: Array<{ rel_path: string; meta: LabDocFrontmatter; body: string }>;
  sources: Array<{
    url: string;
    title: string;
    kind: string;
    host: string;
    technique_count: number;
    technique_ids: string[];
    recipe_ids: string[];
    lab_ids: string[];
  }>;
  zhOverlay?: ZhOverlayBundle;
  staticAssets: {
    agentsMd: string;
    llmsTxt: string;
    manifestJson: string;
    indexJsonl: string;
    graphJson: string;
    glossaryJson?: string;
    web: Record<string, { content: string; contentType: string }>;
  };
}

const TIER_RANK: Record<string, number> = {
  T1_replicated_ablation: 1,
  T2_single_ablation: 2,
  T3_production_adopted: 3,
  T4_practitioner_lore: 4,
  ELSE: 5,
  T5_hypothesis_untested: 5,
};

function normalizeSearchText(text: string): string {
  return ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
}

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+(?:[-.][\p{L}\p{N}]+)*/gu) ?? []).map((t) =>
    t.replace(/[-.]/g, " "),
  );
}

function toCard(meta: TechniqueFrontmatter, overlay?: ContentOverlay | null): TechniqueCard {
  const name = overlay?.name || meta.name;
  const summary = overlay?.summary || meta.summary;
  return {
    id: meta.id,
    name,
    ...(overlay && meta.name !== name ? { name_en: meta.name } : {}),
    category: meta.category,
    era: meta.era,
    summary,
    ...(overlay?.ai_guide ? { ai_guide: overlay.ai_guide } : {}),
    evidence_tier: meta.evidence_tier,
    scaling_verdict: meta.scaling_verdict,
    blast_radius: meta.blast_radius ?? "unspecified",
    modalities: meta.modalities,
    optimizes: meta.optimizes,
    trades_off: meta.trades_off,
    scale_regimes: meta.scale_regimes,
    symptoms_addressed: meta.symptoms_addressed,
    observation_count: meta.observations.length,
    edges: meta.edges,
  };
}

interface NormalizedSearchText {
  name: string;
  summary: string;
  tags: string;
  body: string;
}

interface IndexedTechnique {
  rel_path: string;
  meta: TechniqueFrontmatter;
  body: string;
  card: TechniqueCard;
  zhCard: TechniqueCard;
  zh?: ContentOverlay;
  zhCategoryName: string;
  searchText?: NormalizedSearchText;
  categorySet: Set<string>;
  modalitySet: Set<string>;
  scaleSet: Set<string>;
  axisSet: Set<string>;
  symptomSet: Set<string>;
}

function getSearchText(t: IndexedTechnique): NormalizedSearchText {
  if (t.searchText) return t.searchText;
  const m = t.meta;
  const zh = t.zh;
  const zhGuide = zh?.ai_guide ? `${zh.ai_guide.tldr} ${zh.ai_guide.pain_point} ${zh.ai_guide.when_to_care}` : "";
  const tags = [
    m.id,
    m.category,
    t.zhCategoryName,
    ...m.secondary_categories,
    ...m.aliases,
    ...m.modalities,
    ...m.optimizes,
    ...m.scale_regimes,
    ...m.symptoms_addressed,
    m.evidence_tier,
    m.scaling_verdict,
  ].join(" ");
  t.searchText = {
    name: normalizeSearchText(`${m.name} ${zh?.name ?? ""}`),
    summary: normalizeSearchText(`${m.summary} ${zh?.summary ?? ""} ${zhGuide}`),
    tags: normalizeSearchText(tags),
    body: normalizeSearchText(`${t.body} ${zh?.body ?? ""}`),
  };
  return t.searchText;
}

export class MemoryCatalogStore implements CatalogStore {
  private techniques: IndexedTechnique[];
  private techMap: Map<string, IndexedTechnique>;
  private edgesBySrc: Map<string, Array<{ rel: string; dst: string }>>;
  private edgesByDst: Map<string, Array<{ rel: string; src: string }>>;
  private recipes: Array<{ meta: RecipeFrontmatter; body: string }>;
  private recipeMap: Map<string, { meta: RecipeFrontmatter; body: string }>;
  private recipesByTech: Map<string, Array<{ id: string; name: string; year: number; scale_regime: string }>>;
  private playbooks: Array<{ meta: PlaybookFrontmatter; body: string }>;
  private playbookMap: Map<string, { meta: PlaybookFrontmatter; body: string }>;
  private openProblems: Array<{ meta: OpenProblemFrontmatter; body: string }>;
  private labs: Array<{ rel_path: string; meta: LabFrontmatter; body: string }>;
  private labMap: Map<string, { rel_path: string; meta: LabFrontmatter; body: string }>;
  private labDocsByLab: Map<string, Array<{ rel_path: string; meta: LabDocFrontmatter; body: string }>>;
  private sources: WorkerBundle["sources"];
  private zhOverlay: ZhOverlayBundle;

  constructor(bundle: WorkerBundle) {
    this.zhOverlay = bundle.zhOverlay ?? {
      taxonomy: {},
      glossary: [],
      techniques: {},
      recipes: {},
      playbooks: {},
      openProblems: {},
      labs: {},
      labDocs: {},
    };
    this.techniques = bundle.techniques.map((t) => {
      const m = t.meta;
      const zh = this.zhOverlay.techniques[m.id];
      const zhCategoryName = this.zhOverlay.taxonomy.categories?.[m.category]?.name ?? "";
      return {
        rel_path: t.rel_path,
        meta: m,
        body: t.body,
        card: toCard(m),
        zhCard: toCard(m, zh),
        zh,
        zhCategoryName,
        categorySet: new Set([m.category, ...m.secondary_categories].map((v) => v.toLowerCase())),
        modalitySet: new Set(m.modalities.map((v) => v.toLowerCase())),
        scaleSet: new Set(m.scale_regimes.map((v) => v.toLowerCase())),
        axisSet: new Set(m.optimizes.map((v) => v.toLowerCase())),
        symptomSet: new Set(m.symptoms_addressed.map((v) => v.toLowerCase())),
      };
    });

    this.techMap = new Map(this.techniques.map((t) => [t.meta.id, t]));

    this.edgesBySrc = new Map();
    this.edgesByDst = new Map();
    for (const e of bundle.edges) {
      const sList = this.edgesBySrc.get(e.src) ?? [];
      sList.push({ rel: e.rel, dst: e.dst });
      this.edgesBySrc.set(e.src, sList);

      const dList = this.edgesByDst.get(e.dst) ?? [];
      dList.push({ rel: e.rel, src: e.src });
      this.edgesByDst.set(e.dst, dList);
    }

    this.recipes = [...bundle.recipes].sort((a, b) => b.meta.year - a.meta.year || a.meta.name.localeCompare(b.meta.name));
    this.recipeMap = new Map(this.recipes.map((r) => [r.meta.id, r]));
    this.recipesByTech = new Map();
    for (const r of this.recipes) {
      for (const tid of r.meta.techniques) {
        const list = this.recipesByTech.get(tid) ?? [];
        list.push({
          id: r.meta.id,
          name: r.meta.name,
          year: r.meta.year,
          scale_regime: r.meta.scale_regime,
        });
        this.recipesByTech.set(tid, list);
      }
    }

    this.playbooks = [...bundle.playbooks].sort((a, b) => a.meta.name.localeCompare(b.meta.name));
    this.playbookMap = new Map(this.playbooks.map((p) => [p.meta.id, p]));
    this.openProblems = [...bundle.openProblems].sort((a, b) => a.meta.name.localeCompare(b.meta.name));
    this.labs = [...(bundle.labs ?? [])].sort((a, b) => a.meta.name.localeCompare(b.meta.name));
    this.labMap = new Map(this.labs.map((l) => [l.meta.id, l]));
    this.labDocsByLab = new Map();
    for (const d of bundle.labDocs ?? []) {
      const list = this.labDocsByLab.get(d.meta.lab) ?? [];
      list.push(d);
      this.labDocsByLab.set(d.meta.lab, list);
    }
    for (const list of this.labDocsByLab.values()) {
      list.sort(
        (a, b) =>
          a.meta.kind.localeCompare(b.meta.kind) ||
          (b.meta.year ?? 0) - (a.meta.year ?? 0) ||
          a.meta.title.localeCompare(b.meta.title),
      );
    }
    this.sources = bundle.sources;
  }

  searchTechniques(params: SearchParams): { total: number; items: TechniqueCard[] } {
    const queryTokens = params.q ? tokenize(params.q) : [];
    const category = params.category?.toLowerCase();
    const modality = params.modality?.toLowerCase();
    const scale = params.scale?.toLowerCase();
    const axis = params.axis?.toLowerCase();
    const symptom = params.symptom?.toLowerCase();
    const eraMin = typeof params.era_min === "number" && Number.isFinite(params.era_min) ? params.era_min : undefined;
    const eraMax = typeof params.era_max === "number" && Number.isFinite(params.era_max) ? params.era_max : undefined;
    const scored: Array<{ item: IndexedTechnique; score: number }> = [];

    for (const t of this.techniques) {
      if (category && !t.categorySet.has(category)) continue;
      if (modality && !t.modalitySet.has(modality) && !t.modalitySet.has("modality-agnostic")) continue;
      if (scale && !t.scaleSet.has(scale)) continue;
      if (axis && !t.axisSet.has(axis)) continue;
      if (symptom && !t.symptomSet.has(symptom)) continue;
      if (params.tier && t.meta.evidence_tier !== params.tier) continue;
      if (params.verdict && t.meta.scaling_verdict !== params.verdict) continue;
      if (params.blast_radius && (t.meta.blast_radius ?? "unspecified") !== params.blast_radius) continue;
      if (eraMin !== undefined && t.meta.era < eraMin) continue;
      if (eraMax !== undefined && t.meta.era > eraMax) continue;

      let score = 0;
      if (queryTokens.length > 0) {
        const searchText = getSearchText(t);
        let matchedAll = true;
        for (const tok of queryTokens) {
          const needle = containsCjk(tok) ? tok : ` ${tok}`;
          let tokScore = 0;
          if (searchText.name.includes(needle)) tokScore += 10;
          if (searchText.summary.includes(needle)) tokScore += 5;
          if (searchText.tags.includes(needle)) tokScore += 3;
          if (searchText.body.includes(needle)) tokScore += 1;
          if (tokScore === 0) {
            matchedAll = false;
            break;
          }
          score += tokScore;
        }
        if (!matchedAll) continue;
      }

      scored.push({ item: t, score });
    }

    const sort = params.sort ?? (queryTokens.length > 0 ? "relevance" : "tier");
    scored.sort((a, b) => {
      if (sort === "relevance" && queryTokens.length > 0) {
        if (b.score !== a.score) return b.score - a.score;
        return b.item.meta.era - a.item.meta.era;
      }
      if (sort === "newest") {
        return b.item.meta.era - a.item.meta.era || a.item.meta.name.localeCompare(b.item.meta.name);
      }
      if (sort === "oldest") {
        return a.item.meta.era - b.item.meta.era || a.item.meta.name.localeCompare(b.item.meta.name);
      }
      if (sort === "name") {
        return a.item.meta.name.localeCompare(b.item.meta.name);
      }
      const trA = TIER_RANK[a.item.meta.evidence_tier] ?? 5;
      const trB = TIER_RANK[b.item.meta.evidence_tier] ?? 5;
      if (trA !== trB) return trA - trB;
      if (b.item.meta.era !== a.item.meta.era) return b.item.meta.era - a.item.meta.era;
      return a.item.meta.name.localeCompare(b.item.meta.name);
    });

    const rawLimit = typeof params.limit === "number" && Number.isFinite(params.limit) ? Math.trunc(params.limit) : 50;
    const rawOffset = typeof params.offset === "number" && Number.isFinite(params.offset) ? Math.trunc(params.offset) : 0;
    const limit = Math.min(Math.max(rawLimit, 1), 1000);
    const offset = Math.min(Math.max(rawOffset, 0), Number.MAX_SAFE_INTEGER);
    const wantZh = normalizeLang(params.lang) === "zh";

    return {
      total: scored.length,
      items: scored.slice(offset, offset + limit).map((s) => (wantZh ? s.item.zhCard : s.item.card)),
    };
  }

  getTechnique(id: string, lang?: Lang) {
    const t = this.techMap.get(id);
    if (!t) return null;
    const wantZh = normalizeLang(lang) === "zh";
    const localized = wantZh ? applyTechniqueOverlay(t.meta, t.body, this.zhOverlay.techniques[id]) : { meta: t.meta, body: t.body };

    const outgoing = (this.edgesBySrc.get(id) ?? [])
      .map((e) => {
        const dst = this.techMap.get(e.dst);
        if (!dst) return null;
        return {
          rel: e.rel,
          id: dst.meta.id,
          name: wantZh ? this.zhOverlay.techniques[dst.meta.id]?.name || dst.meta.name : dst.meta.name,
          category: dst.meta.category,
          era: dst.meta.era,
          evidence_tier: dst.meta.evidence_tier,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const incoming = (this.edgesByDst.get(id) ?? [])
      .map((e) => {
        const src = this.techMap.get(e.src);
        if (!src) return null;
        return {
          rel: e.rel,
          id: src.meta.id,
          name: wantZh ? this.zhOverlay.techniques[src.meta.id]?.name || src.meta.name : src.meta.name,
          category: src.meta.category,
          era: src.meta.era,
          evidence_tier: src.meta.evidence_tier,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const usedInRecipes = (this.recipesByTech.get(id) ?? []).map((r) => ({
      ...r,
      name: wantZh ? this.zhOverlay.recipes[r.id]?.name || r.name : r.name,
    }));

    return {
      ...localized.meta,
      ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
      ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
      rel_path: t.rel_path,
      body: localized.body,
      neighborhood: { outgoing, incoming },
      used_in_recipes: usedInRecipes,
    };
  }

  checkStack(ids: string[], lang?: Lang) {
    const cleanIds = [...new Set(ids.map((s) => s.trim()).filter(Boolean))];
    const unknownIds = cleanIds.filter((id) => !this.techMap.has(id));
    const validIds = cleanIds.filter((id) => this.techMap.has(id));
    const validSet = new Set(validIds);
    const wantZh = normalizeLang(lang) === "zh";

    const conflicts: Array<{ a: string; b: string; direction: string }> = [];
    const missingPrerequisites: Array<{ technique: string; requires: string; requires_name: string }> = [];
    const activeSynergies: Array<{ a: string; b: string }> = [];
    const scaleWarnings: Array<{ id: string; verdict: string; evidence_tier: string }> = [];

    const seenPair = new Set<string>();
    for (const srcId of validIds) {
      for (const e of this.edgesBySrc.get(srcId) ?? []) {
        const dst = this.techMap.get(e.dst);
        if (!dst) continue;
        if (e.rel === "conflicts_with" && validSet.has(e.dst)) {
          const [a, b] = [srcId, e.dst].sort();
          const key = `${a}|${b}`;
          if (!seenPair.has(`c:${key}`)) {
            seenPair.add(`c:${key}`);
            conflicts.push({ a, b, direction: `${a} conflicts_with ${b}` });
          }
        } else if (e.rel === "requires" && !validSet.has(e.dst)) {
          missingPrerequisites.push({
            technique: srcId,
            requires: e.dst,
            requires_name: wantZh ? this.zhOverlay.techniques[dst.meta.id]?.name || dst.meta.name : dst.meta.name,
          });
        } else if (e.rel === "synergizes_with" && validSet.has(e.dst)) {
          const [a, b] = [srcId, e.dst].sort();
          const key = `${a}|${b}`;
          if (!seenPair.has(`s:${key}`)) {
            seenPair.add(`s:${key}`);
            activeSynergies.push({ a, b });
          }
        }
      }

      const row = this.techMap.get(srcId)!.meta;
      if (
        row.scaling_verdict === "small-scale-only" ||
        row.scaling_verdict === "untested-at-scale" ||
        row.evidence_tier === "T4_practitioner_lore" ||
        row.evidence_tier === "T5_hypothesis_untested"
      ) {
        scaleWarnings.push({ id: row.id, verdict: row.scaling_verdict, evidence_tier: row.evidence_tier });
      }
    }

    conflicts.sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`));
    missingPrerequisites.sort((x, y) => `${x.technique}|${x.requires}`.localeCompare(`${y.technique}|${y.requires}`));
    activeSynergies.sort((x, y) => `${x.a}|${x.b}`.localeCompare(`${y.a}|${y.b}`));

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
    const rootItem = this.techMap.get(id);
    if (!rootItem) return null;

    const walk = (direction: "upstream" | "downstream") => {
      const visited = new Set<string>([id]);
      const nodes: Array<{ id: string; name: string; category: string; era: number; depth: number }> = [];
      const links: Array<{ src: string; dst: string; rel: "evolved_from" }> = [];
      const queue: Array<{ cur: string; depth: number }> = [{ cur: id, depth: 0 }];

      while (queue.length > 0) {
        const { cur, depth } = queue.shift()!;
        if (depth >= 8) continue;

        const nextIds =
          direction === "upstream"
            ? (this.edgesBySrc.get(cur) ?? []).filter((e) => e.rel === "evolved_from").map((e) => e.dst)
            : (this.edgesByDst.get(cur) ?? []).filter((e) => e.rel === "evolved_from").map((e) => e.src);

        for (const nextId of nextIds) {
          const next = this.techMap.get(nextId);
          if (!next) continue;
          links.push(
            direction === "upstream"
              ? { src: cur, dst: nextId, rel: "evolved_from" }
              : { src: nextId, dst: cur, rel: "evolved_from" },
          );
          if (!visited.has(nextId)) {
            visited.add(nextId);
            nodes.push({
              id: next.meta.id,
              name: next.meta.name,
              category: next.meta.category,
              era: next.meta.era,
              depth: depth + 1,
            });
            queue.push({ cur: nextId, depth: depth + 1 });
          }
        }
      }
      return { nodes, links };
    };

    const upstream = walk("upstream");
    const downstream = walk("downstream");

    return {
      root: {
        id: rootItem.meta.id,
        name: rootItem.meta.name,
        category: rootItem.meta.category,
        era: rootItem.meta.era,
        evidence_tier: rootItem.meta.evidence_tier,
      },
      ancestors: upstream.nodes.sort((a, b) => a.era - b.era),
      descendants: downstream.nodes.sort((a, b) => a.era - b.era),
      links: [...upstream.links, ...downstream.links],
    };
  }

  diagnoseSymptom(symptom: string, scale?: string, lang?: Lang) {
    const wantZh = normalizeLang(lang) === "zh";
    const interventions = this.searchTechniques({ symptom, scale, sort: "tier", limit: 50, lang }).items;
    const playbooks = this.playbooks
      .filter((p) => p.meta.symptoms.includes(symptom))
      .map((p) => (wantZh ? applyPlaybookOverlay(p.meta, "", this.zhOverlay.playbooks[p.meta.id]).meta : p.meta));
    return {
      symptom,
      scale: scale ?? "all",
      interventions,
      playbooks,
    };
  }

  listRecipes(lang?: Lang) {
    const wantZh = normalizeLang(lang) === "zh";
    return this.recipes.map((r) => {
      if (!wantZh) return r.meta;
      const localized = applyRecipeOverlay(r.meta, "", this.zhOverlay.recipes[r.meta.id]);
      return {
        ...localized.meta,
        ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
        ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
      };
    });
  }

  getRecipe(id: string, lang?: Lang) {
    const r = this.recipeMap.get(id);
    if (!r) return null;
    const wantZh = normalizeLang(lang) === "zh";
    const localized = wantZh ? applyRecipeOverlay(r.meta, r.body, this.zhOverlay.recipes[id]) : { meta: r.meta, body: r.body };
    return {
      ...localized.meta,
      ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
      ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
      body: localized.body,
      stack_check: this.checkStack(localized.meta.techniques, lang),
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

    const evolutions: Array<{ from: string; to: string }> = [];
    for (const tb of onlyInB) {
      for (const e of this.edgesBySrc.get(tb) ?? []) {
        if (e.rel === "evolved_from" && onlyInA.includes(e.dst)) {
          evolutions.push({ from: e.dst, to: tb });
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
    const wantZh = normalizeLang(lang) === "zh";
    return this.playbooks.map((p) => {
      if (!wantZh) return { ...p.meta, body: p.body };
      const localized = applyPlaybookOverlay(p.meta, p.body, this.zhOverlay.playbooks[p.meta.id]);
      return {
        ...localized.meta,
        ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
        ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
        body: localized.body,
      };
    });
  }

  getPlaybook(id: string, lang?: Lang) {
    const p = this.playbookMap.get(id);
    if (!p) return null;
    const wantZh = normalizeLang(lang) === "zh";
    if (!wantZh) return { ...p.meta, body: p.body };
    const localized = applyPlaybookOverlay(p.meta, p.body, this.zhOverlay.playbooks[id]);
    return {
      ...localized.meta,
      ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
      ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
      body: localized.body,
    };
  }

  listOpenProblems(lang?: Lang) {
    const wantZh = normalizeLang(lang) === "zh";
    return this.openProblems.map((op) => {
      if (!wantZh) return { ...op.meta, body: op.body };
      const localized = applyOpenProblemOverlay(op.meta, op.body, this.zhOverlay.openProblems[op.meta.id]);
      return {
        ...localized.meta,
        ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
        ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
        body: localized.body,
      };
    });
  }

  listLabs(params?: { q?: string; accelerator?: string; openness?: string; lang?: Lang }) {
    const q = params?.q?.trim().toLowerCase();
    const acc = params?.accelerator?.trim().toLowerCase();
    const open = params?.openness?.trim().toLowerCase();
    const wantZh = normalizeLang(params?.lang) === "zh";
    return this.labs
      .filter((entry) => {
        const l = entry.meta;
        const docs = this.labDocsByLab.get(l.id) ?? [];
        const zhOv = this.zhOverlay.labs[l.id];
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
            zhOv?.name ?? "",
            l.region,
            l.summary,
            zhOv?.summary ?? "",
            ...l.primary_accelerators,
            ...l.interconnects,
            ...l.flagship_models,
            ...l.signature_techniques,
            ...l.recipes,
            ...l.hardware_fleet.flatMap((h) => [h.cluster_or_fleet, h.accelerators, h.scale, h.interconnect, ...h.frameworks, ...h.models]),
            entry.body,
            zhOv?.body ?? "",
            ...docs.flatMap((d) => [d.meta.title, d.meta.summary, d.body]),
          ]
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((entry) => {
        const localized = wantZh ? applyLabOverlay(entry.meta, entry.body, this.zhOverlay.labs[entry.meta.id]) : { meta: entry.meta, body: entry.body };
        return {
          ...localized.meta,
          ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
          ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
          rel_path: entry.rel_path,
          doc_count: (this.labDocsByLab.get(entry.meta.id) ?? []).length,
        };
      });
  }

  getLab(id: string, lang?: Lang) {
    const l = this.labMap.get(id);
    if (!l) return null;
    const docs = this.labDocsByLab.get(id) ?? [];
    const wantZh = normalizeLang(lang) === "zh";
    const localized = wantZh ? applyLabOverlay(l.meta, l.body, this.zhOverlay.labs[id]) : { meta: l.meta, body: l.body };
    return {
      ...localized.meta,
      ...(localized.name_en && localized.name_en !== localized.meta.name ? { name_en: localized.name_en } : {}),
      ...(localized.ai_guide ? { ai_guide: localized.ai_guide } : {}),
      rel_path: l.rel_path,
      body: localized.body,
      documents: docs.map((d) => {
        const dLoc = wantZh ? applyLabDocOverlay(d.meta, d.body, this.zhOverlay.labDocs[`${id}/${d.meta.id}`]) : { meta: d.meta, body: d.body };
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
    if (q && q.trim()) {
      const needle = q.trim().toLowerCase();
      return this.sources
        .filter(
          (s) =>
            s.title.toLowerCase().includes(needle) ||
            s.url.toLowerCase().includes(needle) ||
            s.host.toLowerCase().includes(needle) ||
            s.technique_ids.some((id) => id.toLowerCase().includes(needle)) ||
            s.recipe_ids.some((id) => id.toLowerCase().includes(needle)) ||
            (s.lab_ids || []).some((id) => id.toLowerCase().includes(needle)),
        )
        .slice(0, 2000);
    }
    return this.sources.slice(0, 2000);
  }
}

export function createBundleAssetProvider(bundle: WorkerBundle): StaticAssetProvider {
  return {
    getAgentsMd: () => bundle.staticAssets.agentsMd,
    getLlmsTxt: () => bundle.staticAssets.llmsTxt,
    getManifestJson: () => bundle.staticAssets.manifestJson,
    getIndexJsonl: () => bundle.staticAssets.indexJsonl,
    getGraphJson: () => bundle.staticAssets.graphJson,
    getGlossaryJson: () => bundle.staticAssets.glossaryJson ?? null,
    getWebAsset: (filename: string) => bundle.staticAssets.web[filename] ?? null,
  };
}
