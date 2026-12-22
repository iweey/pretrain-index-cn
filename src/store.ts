import type { AiGuide, Lang } from "./i18n.ts";
import type {
  LabDocFrontmatter,
  LabFrontmatter,
  OpenProblemFrontmatter,
  PlaybookFrontmatter,
  RecipeFrontmatter,
  TechniqueFrontmatter,
} from "./schema.ts";

export interface TechniqueCard {
  id: string;
  name: string;
  name_en?: string;
  category: string;
  era: number;
  summary: string;
  ai_guide?: AiGuide;
  evidence_tier: string;
  scaling_verdict: string;
  blast_radius: string;
  modalities: string[];
  optimizes: string[];
  trades_off: string[];
  scale_regimes: string[];
  symptoms_addressed: string[];
  observation_count: number;
  edges: TechniqueFrontmatter["edges"];
}

export interface SearchParams {
  q?: string;
  category?: string;
  modality?: string;
  scale?: string;
  axis?: string;
  tier?: string;
  verdict?: string;
  blast_radius?: string;
  symptom?: string;
  era_min?: number;
  era_max?: number;
  sort?: "relevance" | "newest" | "oldest" | "tier" | "name";
  limit?: number;
  offset?: number;
  lang?: Lang;
}

export interface CatalogStore {
  searchTechniques(params: SearchParams): { total: number; items: TechniqueCard[] };
  getTechnique(id: string, lang?: Lang): Record<string, unknown> | null;
  checkStack(
    ids: string[],
    lang?: Lang,
  ): {
    checked_ids: string[];
    unknown_ids: string[];
    conflicts: Array<{ a: string; b: string; direction: string }>;
    missing_prerequisites: Array<{ technique: string; requires: string; requires_name: string }>;
    active_synergies: Array<{ a: string; b: string }>;
    scale_warnings: Array<{ id: string; verdict: string; evidence_tier: string }>;
  };
  traceLineage(id: string): Record<string, unknown> | null;
  diagnoseSymptom(
    symptom: string,
    scale?: string,
    lang?: Lang,
  ): {
    symptom: string;
    scale: string;
    interventions: TechniqueCard[];
    playbooks: PlaybookFrontmatter[];
  };
  listRecipes(lang?: Lang): Array<RecipeFrontmatter & { name_en?: string; ai_guide?: AiGuide }>;
  getRecipe(id: string, lang?: Lang): Record<string, unknown> | null;
  diffRecipes(aId: string, bId: string, lang?: Lang): Record<string, unknown> | null;
  listPlaybooks(lang?: Lang): Array<PlaybookFrontmatter & { body: string; name_en?: string; ai_guide?: AiGuide }>;
  getPlaybook(id: string, lang?: Lang): (PlaybookFrontmatter & { body: string; name_en?: string; ai_guide?: AiGuide }) | null;
  listOpenProblems(lang?: Lang): Array<OpenProblemFrontmatter & { body: string; name_en?: string; ai_guide?: AiGuide }>;
  listLabs(params?: { q?: string; accelerator?: string; openness?: string; lang?: Lang }): Array<LabFrontmatter & { rel_path: string; doc_count: number; name_en?: string; ai_guide?: AiGuide }>;
  getLab(
    id: string,
    lang?: Lang,
  ): (LabFrontmatter & {
    rel_path: string;
    body: string;
    name_en?: string;
    ai_guide?: AiGuide;
    documents: Array<LabDocFrontmatter & { rel_path: string; body: string; title_en?: string; ai_guide?: AiGuide }>;
  }) | null;
  listSources(q?: string): Array<Record<string, unknown>>;
}

export interface StaticAssetProvider {
  getAgentsMd(): string | null;
  getLlmsTxt(): string | null;
  getManifestJson(): string | null;
  getIndexJsonl(): string | null;
  getGraphJson(): string | null;
  getGlossaryJson(): string | null;
  getWebAsset(filename: string): { content: string | Uint8Array; contentType: string } | null;
}
