// Zero-framework vanilla ES module workbench for pretrain-index (bilingual EN/ZH + AI beginner glossary + Deep-Dive Visual Lab)
import { hasDeepLab, renderDeepLabStudio, resolveLabId, unmountDeepLab } from "./deep-lab.js";

const state = {
  lang: "zh",
  aiGuideEnabled: true,
  manifest: null,
  glossary: [],
  glossaryById: new Map(),
  glossaryByToken: new Map(),
  glossaryRegex: null,
  techniques: [],
  recipes: [],
  labs: [],
  labBodies: new Map(),
  activeLabHw: "",
  playbooks: [],
  problems: [],
  sources: [],
  activeSourceHost: "",
  stackIds: new Set(),
  activeView: "techniques",
  activeStudioId: "aux-loss-free-moe-balancing",
  selectedId: null,
};

const BASE_URL =
  typeof window !== "undefined"
    ? new URL("./", window.location.href).href.replace(/\/$/, "")
    : "http://127.0.0.1:4174";

function apiUrl(path) {
  return `${BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

function getCommands() {
  return {
    mcp: { prompt: "MCP", code: `${BASE_URL}/mcp` },
    cli: { prompt: "$", code: 'npm run cli -- search "logit explosion" --scale frontier' },
    api: { prompt: "$", code: `curl -s "${BASE_URL}/api/v1/techniques?scale=frontier&axis=stability&lang=${state.lang}" | jq` },
    jsonl: { prompt: "$", code: `curl -s ${BASE_URL}/api/v1/index.jsonl | head -n 5` },
    graph: { prompt: "$", code: `curl -s "${BASE_URL}/api/v1/graph/check?ids=muon-optimizer,qk-norm,fp8-blockwise-training&lang=${state.lang}" | jq` },
    contribute: { prompt: "$", code: "cp templates/technique.md techniques/optimizers/my-method.md && npm run check" },
  };
}

const UI_STRINGS = {
  zh: {
    page_title: "pretrain-index · 基础模型预训练知识库与轻量图谱",
    skip_to_workbench: "跳转到工作台",
    nav_studio: "✦ 深度研习",
    nav_techniques: "技术索引",
    nav_stack: "组合检查",
    nav_recipes: "训练配方",
    nav_labs: "前沿实验室",
    nav_playbooks: "排障手册",
    nav_sources: "一手文献",
    nav_docs: "API 文档 ↗",
    ai_guide_toggle: "AI 导读",
    meta_rev: "版本",
    meta_tech: "技术条目",
    meta_edges: "图谱关系",
    meta_recipes: "训练配方",
    meta_labs: "前沿实验室",
    meta_sources: "一手文献",
    meta_license: "协议",
    hero_title_line1: "大模型预训练技术图谱，",
    hero_title_line2: "为工程师、学习者与 Agent 而建。",
    hero_lead:
      "从经典基石到前沿方法与工程实战——按模型规模、优化维度、证据可信度与关系图谱系统索引。悬停带虚线的专业术语可随时查看 AI 通俗讲解。",
    dock_contribute: "贡献",
    copy: "复制",
    copied: "已复制",
    search_label: "全文搜索（支持中英文）",
    search_placeholder: "搜中文或英文：注意力、量化、muon、fp8…",
    filter_modality: "模态 (Modality)",
    filter_scale: "模型规模 (Scale)",
    filter_axis: "优化目标 (Optimizes)",
    filter_tier: "证据等级 (Evidence Tier)",
    filter_symptom: "训练故障诊断 (Symptom)",
    filter_category: "技术分类 (Category)",
    filter_sort: "排序方式",
    all_modalities: "全部模态",
    all_scales: "全部规模",
    any_axis: "不限优化目标",
    all_tiers: "全部等级 (T1–T5)",
    no_symptom: "未选择故障症状",
    all_categories: "全部分类",
    sort_tier: "证据等级（T1 优先）",
    sort_newest: "最新年份优先",
    sort_oldest: "最早年份优先",
    sort_name: "按名称排序",
    sort_relevance: "搜索相关性",
    reset_filters: "重置筛选条件",
    evidence_profile: "证据分布概览",
    meter_t12: "T1–T2 消融验证",
    meter_t34: "T3–T4 生产/经验",
    meter_t5: "T5 未验证假说",
    stack_tray: "技术栈对比篮",
    clear: "清空",
    stack_empty_hint: "点击任意技术的「+ 加入组合」，测试彼此是否存在冲突或缺少前置依赖。",
    run_stack_check: "运行图谱兼容性检查 →",
    tab_techniques: "技术条目",
    tab_studio: "✦ AI 深度研习室",
    tab_stack: "组合兼容性",
    tab_recipes: "训练配方与对比",
    tab_labs: "前沿实验室与算力",
    tab_playbooks: "排障手册",
    tab_problems: "开放问题",
    tab_sources: "一手文献",
    fast_paths: "快捷接口：",
    th_technique: "技术名称",
    th_era: "年份",
    th_category: "分类",
    th_verdict: "缩放结论",
    th_tier: "证据",
    th_graph: "图谱",
    th_action: "操作",
    matched_count: (n) => `共匹配 ${n} 项预训练技术`,
    no_tech_match: "没有符合当前筛选条件的技术条目。",
    add_stack: "+ 加入组合",
    in_stack: "✓ 已加入",
    close: "关闭 ×",
    graph_neighbors: (n) => `轻量图谱 1 跳关联（${n} 条关系）`,
    no_edges: "暂未收录直接关联边。",
    observations: (n) => `实证观测记录（${n} 条）`,
    used_in_recipes: (n) => `采用该技术的代表配方（${n} 个）`,
    stack_kicker: "轻量图谱 · 技术组合兼容性检查器",
    stack_desc: "输入一组技术 ID，自动检查互斥冲突（conflicts_with）、缺失前置依赖（requires）、协同增效（synergizes_with）以及规模/证据预警。",
    stack_placeholder: "例如：muon-optimizer, qk-norm, fp8-blockwise-training",
    stack_submit: "检查组合",
    conflicts: "互斥冲突",
    no_conflicts: "未检测到直接互斥冲突。",
    missing_prereqs: "缺失前置依赖",
    no_missing_prereqs: "所有已知前置依赖均已满足。",
    active_synergies: "协同增效组合",
    no_synergies: "未记录显式协同搭配。",
    scale_warnings: "规模与证据预警",
    no_scale_warnings: "所选技术均为 T1–T3 且已验证可规模化放大。",
    unknown_ids: "未识别的技术 ID",
    recipes_diff_kicker: "对比两个端到端训练配方",
    recipes_diff_btn: "对比差异",
    recipes_all_kicker: "全部代表性训练配方",
    shared_tech: (n) => `共同采用的技术（${n} 项）`,
    only_in: (name, n) => `仅 ${name} 采用（${n} 项）`,
    direct_evo: (n) => `直接演进替代链（${n} 条）`,
    none: "无",
    labs_kicker: "前沿实验室 —— 预训练算力集群与独家工程方法",
    labs_desc: "追踪全球前沿 AI 实验室如何在 NVIDIA GPU、Google TPU、AWS Trainium、AMD Instinct 与 Grace Hopper 集群上完成大模型预训练，涵盖互联拓扑、故障运维与独家架构技巧。",
    labs_placeholder: "按实验室、芯片（TPU、Trainium、GB200、H800）、互联（RoCEv2、InfiniBand）或模型筛选…",
    labs_count: (f, t) => `显示 ${f} / ${t} 个前沿实验室档案`,
    no_labs_match: "没有符合当前条件的前沿实验室档案。",
    read_dossier: "展开完整档案 ▾",
    hide_dossier: "收起档案 ▴",
    loading: "加载中…",
    lab_sub_docs: (n) => `实验室专题子档案（${n} 篇）`,
    verified_sources: (n) => `已核验一手来源（${n} 篇）`,
    sig_techniques: (n) => `代表性技术栈（${n} 项）`,
    th_cluster: "集群 / 算力池",
    th_accel: "加速芯片",
    th_scale: "规模",
    th_interconnect: "互联网络",
    th_models: "代表模型",
    playbooks_kicker: "训练故障诊断与提效实战手册",
    problems_kicker: "前沿开放问题与可能已过时的瓶颈假说",
    sources_kicker: "一手参考文献、溯源规范与方法论",
    sources_desc:
      "本知识库中全部技术条目（354/354）、前沿实验室档案（24/24）与实验观测数据均基于公开可验证的一手文献（顶会论文、arXiv 预印本、前沿技术报告与开源训练代码库）整理，并强制要求提供可溯源 URL、章节/表格定位符及 T1–T5 证据等级。",
    sources_credit: "灵感源自",
    sources_report: "反馈引用错误 ↗",
    sources_placeholder: "按论文标题、arXiv/DOI 链接、域名或关联技术 ID 筛选…",
    sources_count: (f, t) => `显示 ${f} / ${t} 篇一手参考文献`,
    no_sources_match: "没有符合当前条件的参考文献。",
    all_label: "全部",
    all_fleets: "全部算力集群",
    ai_guide_title: "✦ AI 新手导读（大白话速览）",
    ai_guide_tldr: "一句话看懂",
    ai_guide_pain: "解决什么痛点",
    ai_guide_when: "何时需要关注",
    gp_one_liner: "大白话",
    gp_analogy: "通俗类比",
    gp_why: "为什么重要",
    gp_footer: "AI 术语讲解 · Esc 或点击空白关闭",
    target_scales: "适用规模：",
    active_params: "激活参数",
  },
  en: {
    page_title: "pretrain-index · Foundation Model Pre-Training Knowledge & Lite-Graph",
    skip_to_workbench: "Skip to workbench",
    nav_studio: "✦ visual-lab",
    nav_techniques: "index",
    nav_stack: "stack-check",
    nav_recipes: "recipes",
    nav_labs: "labs",
    nav_playbooks: "playbooks",
    nav_sources: "sources",
    nav_docs: "Scalar Docs ↗",
    ai_guide_toggle: "AI Guide",
    meta_rev: "REV",
    meta_tech: "TECHNIQUES",
    meta_edges: "EDGES",
    meta_recipes: "RECIPES",
    meta_labs: "LABS",
    meta_sources: "SOURCES",
    meta_license: "LICENSE",
    hero_title_line1: "Pre-training techniques,",
    hero_title_line2: "indexed for engineers & agents.",
    hero_lead:
      "From classic foundations to bleeding-edge methods and practitioner lore—structured by scale regime, optimization axis, evidence tier, and a typed lite-graph.",
    dock_contribute: "Contribute",
    copy: "Copy",
    copied: "Copied",
    search_label: "Search corpus (FTS5 / Bilingual)",
    search_placeholder: "muon, logit spike, fp8, 124M…",
    filter_modality: "Modality",
    filter_scale: "Scale Regime",
    filter_axis: "Optimizes",
    filter_tier: "Evidence Tier",
    filter_symptom: "Diagnose Symptom",
    filter_category: "Category",
    filter_sort: "Sort Order",
    all_modalities: "All modalities",
    all_scales: "All scales",
    any_axis: "Any axis",
    all_tiers: "All tiers (T1–T5)",
    no_symptom: "None selected",
    all_categories: "All categories",
    sort_tier: "Evidence Tier (T1 first)",
    sort_newest: "Newest Era",
    sort_oldest: "Oldest Era",
    sort_name: "Alphabetical",
    sort_relevance: "Search Relevance",
    reset_filters: "Reset filters",
    evidence_profile: "Evidence Profile",
    meter_t12: "T1–T2 Ablated",
    meter_t34: "T3–T4 Prod/Lore",
    meter_t5: "T5 Hypothesis",
    stack_tray: "Stack Tray",
    clear: "clear",
    stack_empty_hint: 'Click "+ stack" on any technique to test conflicts & prerequisites.',
    run_stack_check: "Run Lite-Graph Check →",
    tab_techniques: "Techniques",
    tab_studio: "✦ AI Visual Lab",
    tab_stack: "Stack Check",
    tab_recipes: "Recipes & Diff",
    tab_labs: "Labs & Hardware",
    tab_playbooks: "Playbooks",
    tab_problems: "Open Problems",
    tab_sources: "Sources",
    fast_paths: "Fast paths:",
    th_technique: "Technique",
    th_era: "Era",
    th_category: "Category",
    th_verdict: "Verdict",
    th_tier: "Tier",
    th_graph: "Graph",
    th_action: "Action",
    matched_count: (n) => `${n} technique${n === 1 ? "" : "s"} matched`,
    no_tech_match: "No techniques match the active filters.",
    add_stack: "+ stack",
    in_stack: "✓ stack",
    close: "Close ×",
    graph_neighbors: (n) => `Lite-Graph 1-Hop Neighborhood (${n} edges)`,
    no_edges: "No recorded graph edges yet.",
    observations: (n) => `Empirical Observations (${n})`,
    used_in_recipes: (n) => `Used in Recipes (${n})`,
    stack_kicker: "Lite-Graph Stack Compatibility Checker",
    stack_desc: "Checks conflicts_with, missing requires, active synergizes_with, and scale/epistemic warnings across any set of techniques.",
    stack_placeholder: "e.g. muon-optimizer, qk-norm, fp8-blockwise-training",
    stack_submit: "Check Stack",
    conflicts: "Conflicts",
    no_conflicts: "No direct conflicts detected.",
    missing_prereqs: "Missing Prerequisites",
    no_missing_prereqs: "All listed prerequisites are satisfied.",
    active_synergies: "Active Synergies",
    no_synergies: "No explicit synergy pairs recorded.",
    scale_warnings: "Scale & Epistemic Warnings",
    no_scale_warnings: "All selected techniques are T1–T3 and verified to scale.",
    unknown_ids: "Unknown IDs",
    recipes_diff_kicker: "Compare Composed Recipes",
    recipes_diff_btn: "Diff Stacks",
    recipes_all_kicker: "All Recipes",
    shared_tech: (n) => `Shared Techniques (${n})`,
    only_in: (name, n) => `Only in ${name} (${n})`,
    direct_evo: (n) => `Direct Evolutionary Leaps (${n})`,
    none: "None",
    labs_kicker: "Frontier Labs — Pre-Training Hardware Fleets & Niche Methods",
    labs_desc:
      "Track how frontier AI labs pre-train models across NVIDIA GPUs, Google TPUs, AWS Trainium, AMD Instinct, and Grace Hopper fleets—including interconnects, cluster topologies, failure ops, and lab-specific architectural alchemy.",
    labs_placeholder: "Filter by lab, chip (TPU, Trainium, GB200, GH200, H800, MI250X), interconnect (RoCEv2, Spectrum-X), model, or trick…",
    labs_count: (f, t) => `${f} of ${t} frontier lab dossier${t === 1 ? "" : "s"}`,
    no_labs_match: "No frontier lab dossiers match the active filter.",
    read_dossier: "Read full dossier ▾",
    hide_dossier: "Hide dossier ▴",
    loading: "Loading…",
    lab_sub_docs: (n) => `Lab Sub-Dossiers (${n})`,
    verified_sources: (n) => `Verified Primary Sources (${n})`,
    sig_techniques: (n) => `Signature Techniques (${n})`,
    th_cluster: "Cluster / Fleet",
    th_accel: "Accelerators",
    th_scale: "Scale",
    th_interconnect: "Interconnect",
    th_models: "Models",
    playbooks_kicker: "Diagnostic & Hill-Climbing Playbooks",
    problems_kicker: "Open Problems & Expired Bottlenecks",
    sources_kicker: "Primary Sources, Provenance & Methodology",
    sources_desc:
      "Every technique (354/354), frontier lab dossier (24/24), and empirical observation in pretrain-index is synthesized clean-room (CC0-1.0) from publicly accessible primary literature—peer-reviewed journals, arXiv preprints, frontier technical reports, and open-source training repos—with schema-enforced URLs, section/table locators, and explicit T1–T5 epistemic tiers.",
    sources_credit: "Inspired by",
    sources_report: "Report a citation issue ↗",
    sources_placeholder: "Filter sources by title, arXiv/DOI URL, host, or citing technique…",
    sources_count: (f, t) => `${f} of ${t} canonical primary source${t === 1 ? "" : "s"}`,
    no_sources_match: "No sources match the active filter.",
    all_label: "All",
    all_fleets: "All Fleets",
    ai_guide_title: "✦ AI Beginner Guide",
    ai_guide_tldr: "TL;DR",
    ai_guide_pain: "Why it exists",
    ai_guide_when: "When to care",
    gp_one_liner: "Plain English",
    gp_analogy: "Analogy",
    gp_why: "Why it matters",
    gp_footer: "AI Glossary · Esc or click outside to close",
    target_scales: "Target:",
    active_params: "active",
  },
};

function t(key, ...args) {
  const dict = UI_STRINGS[state.lang] || UI_STRINGS.zh;
  const val = dict[key];
  return typeof val === "function" ? val(...args) : val ?? key;
}

function zhTax() {
  return state.manifest?.i18n?.zh?.taxonomy || {};
}

function labelCategory(id) {
  if (state.lang === "zh") return zhTax().categories?.[id]?.name || id;
  return id;
}

function labelVerdict(id) {
  if (state.lang === "zh") return zhTax().scaling_verdicts?.[id]?.label || id;
  return id;
}

function labelTier(id) {
  if (state.lang === "zh") return zhTax().evidence_tiers?.[id]?.name || id;
  return id;
}

function labelBlastRadius(id) {
  if (state.lang === "zh") return zhTax().blast_radius?.[id]?.label || id;
  return `blast:${id}`;
}

function labelEdgeRel(rel) {
  if (state.lang === "zh") return zhTax().edge_relations?.[rel]?.label || rel;
  return rel;
}

function labelModality(id) {
  if (state.lang === "zh") return zhTax().modalities?.[id]?.name || id;
  return id;
}

function labelAxis(id) {
  if (state.lang === "zh") return zhTax().optimization_axes?.[id]?.name || id;
  return id;
}

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) node.setAttribute(k, String(v));
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child == null) continue;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

// --- AI Glossary Engine & Accessible Top-Layer Popover ---
const glossaryPopoverState = {
  activeTrigger: null,
  pinned: false,
  openTimer: null,
  closeTimer: null,
  isOpen: false,
};

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildGlossaryIndex(items) {
  state.glossary = Array.isArray(items) ? items : [];
  state.glossaryById.clear();
  state.glossaryByToken.clear();
  const tokens = [];

  for (const item of state.glossary) {
    state.glossaryById.set(item.id, item);
    const candidates = [item.term, ...(item.aliases || [])].filter((s) => typeof s === "string" && s.trim().length >= 2);
    for (const rawTok of candidates) {
      const tok = rawTok.trim();
      const key = tok.toLowerCase();
      if (!state.glossaryByToken.has(key)) {
        state.glossaryByToken.set(key, item.id);
        tokens.push(tok);
      }
    }
  }

  tokens.sort((a, b) => b.length - a.length);
  if (tokens.length === 0) {
    state.glossaryRegex = null;
    return;
  }

  const parts = tokens.map((tok) => {
    const escaped = escapeRegExp(tok);
    const isAsciiWord = /^[A-Za-z0-9][A-Za-z0-9 _./+-]*[A-Za-z0-9]$/.test(tok) || /^[A-Za-z0-9]+$/.test(tok);
    return isAsciiWord ? `(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])` : escaped;
  });

  state.glossaryRegex = new RegExp(`(${parts.join("|")})`, "gi");
}

function annotateGlossaryTerms(rootNode) {
  if (!rootNode || state.lang !== "zh" || !state.aiGuideEnabled || !state.glossaryRegex) return;

  const SKIP_TAGS = new Set(["CODE", "PRE", "A", "BUTTON", "SCRIPT", "STYLE", "H1", "H2", "H3", "H4", "SVG", "TEXTAREA", "INPUT"]);
  const seenInScope = new Set();
  const textNodes = [];

  const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!node.nodeValue || node.nodeValue.trim().length < 2) return NodeFilter.FILTER_REJECT;
      let cur = node.parentElement;
      while (cur && cur !== rootNode) {
        if (SKIP_TAGS.has(cur.tagName) || cur.classList.contains("katex") || cur.classList.contains("glossary-term")) {
          return NodeFilter.FILTER_REJECT;
        }
        cur = cur.parentElement;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  while (walker.nextNode()) textNodes.push(walker.currentNode);

  for (const node of textNodes) {
    const text = node.nodeValue;
    state.glossaryRegex.lastIndex = 0;
    const matches = [...text.matchAll(state.glossaryRegex)];
    if (matches.length === 0) continue;

    const frag = document.createDocumentFragment();
    let lastIdx = 0;
    let changed = false;

    for (const m of matches) {
      const matched = m[0];
      const termId = state.glossaryByToken.get(matched.toLowerCase());
      if (!termId || seenInScope.has(termId)) continue;
      seenInScope.add(termId);
      changed = true;

      if (m.index > lastIdx) {
        frag.append(document.createTextNode(text.slice(lastIdx, m.index)));
      }
      frag.append(
        el("button", {
          type: "button",
          class: "glossary-term",
          "data-glossary-id": termId,
          "aria-expanded": "false",
          "aria-describedby": "glossary-popover",
          text: matched,
        }),
      );
      lastIdx = m.index + matched.length;
    }

    if (changed) {
      if (lastIdx < text.length) {
        frag.append(document.createTextNode(text.slice(lastIdx)));
      }
      node.parentNode.replaceChild(frag, node);
    }
  }
}

function positionGlossaryPopover(popover, trigger) {
  const rect = trigger.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const gap = 8;

  // Measure popover dimensions cleanly while visible
  const popRect = popover.getBoundingClientRect();
  const width = popRect.width || Math.min(370, vw - 24);
  const height = popRect.height || 180;

  let top = rect.bottom + gap;
  if (top + height > vh - 12 && rect.top - height - gap > 12) {
    top = rect.top - height - gap;
  } else {
    top = Math.max(12, Math.min(top, vh - height - 12));
  }

  let left = rect.left;
  if (left + width > vw - 12) {
    left = vw - width - 12;
  }
  left = Math.max(12, left);

  popover.style.top = `${Math.round(top)}px`;
  popover.style.left = `${Math.round(left)}px`;
}

function showGlossaryPopover(trigger, pin = false) {
  const popover = $("#glossary-popover");
  if (!popover || !trigger) return;
  const id = trigger.dataset.glossaryId;
  const entry = state.glossaryById.get(id);
  if (!entry) return;

  clearTimeout(glossaryPopoverState.closeTimer);
  clearTimeout(glossaryPopoverState.openTimer);

  if (glossaryPopoverState.activeTrigger && glossaryPopoverState.activeTrigger !== trigger) {
    glossaryPopoverState.activeTrigger.setAttribute("aria-expanded", "false");
  }

  glossaryPopoverState.activeTrigger = trigger;
  glossaryPopoverState.pinned = pin;
  trigger.setAttribute("aria-expanded", "true");

  popover.textContent = "";
  popover.append(
    el("div", { class: "gp-head" }, [
      el("span", { class: "gp-title", text: entry.zh || entry.term }),
      el("span", { class: "gp-cat", text: entry.category }),
    ]),
    el("div", { class: "gp-section" }, [
      el("span", { class: "gp-section-label", text: t("gp_one_liner") }),
      el("span", { text: entry.one_liner }),
    ]),
    el("div", { class: "gp-section" }, [
      el("span", { class: "gp-section-label", text: t("gp_analogy") }),
      el("span", { text: entry.analogy }),
    ]),
    el("div", { class: "gp-section" }, [
      el("span", { class: "gp-section-label", text: t("gp_why") }),
      el("span", { text: entry.why_matters }),
    ]),
    el("div", { class: "gp-footer" }, [
      el("span", { text: entry.term }),
      el("span", { text: t("gp_footer") }),
    ]),
  );

  try {
    if (typeof popover.showPopover === "function") {
      if (!popover.matches(":popover-open")) popover.showPopover();
    } else {
      popover.classList.add("is-open");
    }
  } catch {
    popover.classList.add("is-open");
  }
  glossaryPopoverState.isOpen = true;
  positionGlossaryPopover(popover, trigger);
}

function hideGlossaryPopover() {
  const popover = $("#glossary-popover");
  if (!popover) return;
  clearTimeout(glossaryPopoverState.openTimer);
  clearTimeout(glossaryPopoverState.closeTimer);
  if (glossaryPopoverState.activeTrigger) {
    glossaryPopoverState.activeTrigger.setAttribute("aria-expanded", "false");
    glossaryPopoverState.activeTrigger = null;
  }
  glossaryPopoverState.pinned = false;
  glossaryPopoverState.isOpen = false;
  try {
    if (typeof popover.hidePopover === "function" && popover.matches(":popover-open")) {
      popover.hidePopover();
    }
  } catch {}
  popover.classList.remove("is-open");
}

function initGlossaryPopover() {
  const popover = $("#glossary-popover");
  if (!popover) return;

  // Fallback for browsers that lack popover="hint" (defaults to manual); switch to auto on click-open
  try {
    const probe = document.createElement("div");
    probe.setAttribute("popover", "hint");
    if (probe.popover && probe.popover !== "hint") {
      popover.setAttribute("popover", "auto");
    }
  } catch {}

  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const btn = e.target.closest?.(".glossary-term");
    if (!btn) return;
    clearTimeout(glossaryPopoverState.closeTimer);
    if (glossaryPopoverState.activeTrigger === btn && glossaryPopoverState.isOpen) return;
    const delay = glossaryPopoverState.isOpen ? 0 : 160;
    clearTimeout(glossaryPopoverState.openTimer);
    glossaryPopoverState.openTimer = setTimeout(() => showGlossaryPopover(btn, false), delay);
  });

  document.addEventListener("pointerout", (e) => {
    if (e.pointerType === "touch") return;
    const btn = e.target.closest?.(".glossary-term");
    if (!btn) return;
    clearTimeout(glossaryPopoverState.openTimer);
    if (glossaryPopoverState.pinned) return;
    glossaryPopoverState.closeTimer = setTimeout(() => {
      if (!popover.matches(":hover")) hideGlossaryPopover();
    }, 180);
  });

  popover.addEventListener("pointerenter", () => {
    clearTimeout(glossaryPopoverState.closeTimer);
  });

  popover.addEventListener("pointerleave", () => {
    if (glossaryPopoverState.pinned) return;
    glossaryPopoverState.closeTimer = setTimeout(hideGlossaryPopover, 180);
  });

  document.addEventListener("focusin", (e) => {
    const btn = e.target.closest?.(".glossary-term");
    if (btn) showGlossaryPopover(btn, false);
  });

  document.addEventListener("focusout", (e) => {
    const btn = e.target.closest?.(".glossary-term");
    if (btn && !glossaryPopoverState.pinned) {
      glossaryPopoverState.closeTimer = setTimeout(hideGlossaryPopover, 120);
    }
  });

  document.addEventListener("click", (e) => {
    const btn = e.target.closest?.(".glossary-term");
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      if (glossaryPopoverState.activeTrigger === btn && glossaryPopoverState.isOpen && glossaryPopoverState.pinned) {
        hideGlossaryPopover();
      } else {
        showGlossaryPopover(btn, true);
      }
      return;
    }
    if (glossaryPopoverState.isOpen && !popover.contains(e.target)) {
      hideGlossaryPopover();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && glossaryPopoverState.isOpen) {
      hideGlossaryPopover();
    }
  });

  window.addEventListener(
    "scroll",
    () => {
      if (glossaryPopoverState.isOpen && glossaryPopoverState.activeTrigger) {
        positionGlossaryPopover(popover, glossaryPopoverState.activeTrigger);
      }
    },
    { passive: true },
  );
}

function renderAiGuideCard(guide) {
  if (!guide || state.lang !== "zh" || !state.aiGuideEnabled) return null;
  const body = el("div", { class: "ai-guide-body" }, [
    el("div", { class: "ai-guide-row" }, [
      el("span", { class: "ai-guide-label", text: t("ai_guide_tldr") }),
      el("span", { text: guide.tldr }),
    ]),
    el("div", { class: "ai-guide-row" }, [
      el("span", { class: "ai-guide-label", text: t("ai_guide_pain") }),
      el("span", { text: guide.pain_point }),
    ]),
    el("div", { class: "ai-guide-row" }, [
      el("span", { class: "ai-guide-label", text: t("ai_guide_when") }),
      el("span", { text: guide.when_to_care }),
    ]),
  ]);
  const card = el("details", { class: "ai-guide-card", open: "" }, [
    el("summary", { text: t("ai_guide_title") }),
    body,
  ]);
  annotateGlossaryTerms(body);
  return card;
}

// --- Theme Switch (follows modern-web-guidance dark-mode-toggle) ---
function initTheme() {
  const meta = $('meta[name="color-scheme"]');
  const buttons = $$(".switch button[data-theme]");

  function applyTheme(mode, persist = true) {
    const val = mode === "light" || mode === "dark" ? mode : "light dark";
    meta.content = val;
    if (persist) {
      try {
        if (mode === "system") localStorage.removeItem("color-scheme");
        else localStorage.setItem("color-scheme", mode);
      } catch {}
    }
    for (const b of buttons) {
      b.setAttribute("aria-pressed", String(b.dataset.theme === mode));
    }
  }

  let initial = "system";
  try {
    const stored = localStorage.getItem("color-scheme");
    if (stored === "light" || stored === "dark") initial = stored;
  } catch {}
  applyTheme(initial, false);

  for (const b of buttons) {
    b.addEventListener("click", () => applyTheme(b.dataset.theme, true));
  }

  window.addEventListener("storage", (ev) => {
    if (ev.key === "color-scheme") {
      applyTheme(ev.newValue === "light" || ev.newValue === "dark" ? ev.newValue : "system", false);
    }
  });
}

// --- Language & AI Beginner Guide Switch ---
function applyStaticTranslations() {
  document.documentElement.lang = state.lang === "zh" ? "zh-CN" : "en";
  document.title = t("page_title");

  for (const node of $$("[data-i18n]")) {
    const key = node.dataset.i18n;
    if (key) node.textContent = t(key);
  }

  const h1 = $("#hero-title");
  if (h1) {
    h1.textContent = "";
    h1.append(document.createTextNode(t("hero_title_line1")), el("br"), document.createTextNode(t("hero_title_line2")));
  }
  const lead = $("#hero-lead");
  if (lead) lead.textContent = t("hero_lead");

  const qInput = $("#q-input");
  if (qInput) qInput.placeholder = t("search_placeholder");
  const stackInput = $("#stack-ids-input");
  if (stackInput) stackInput.placeholder = t("stack_placeholder");
  const labsInput = $("#labs-filter");
  if (labsInput) labsInput.placeholder = t("labs_placeholder");
  const sourcesInput = $("#sources-filter");
  if (sourcesInput) sourcesInput.placeholder = t("sources_placeholder");

  for (const b of $$(".lang-switch button[data-lang]")) {
    b.setAttribute("aria-pressed", String(b.dataset.lang === state.lang));
  }

  const aiBtn = $("#ai-guide-toggle");
  if (aiBtn) {
    aiBtn.hidden = state.lang !== "zh";
    aiBtn.setAttribute("aria-pressed", String(state.aiGuideEnabled));
  }

  refreshDockCommand();
  populateFilterDropdowns();
  renderStackTray();
}

function populateFilterDropdowns() {
  if (!state.manifest) return;
  const tax = state.manifest.taxonomy;
  const zh = zhTax();

  const refill = (sel, emptyLabel, items, labelFn) => {
    const node = $(sel);
    if (!node) return;
    const prev = node.value;
    node.textContent = "";
    node.append(el("option", { value: "", text: emptyLabel }));
    for (const item of items) {
      node.append(el("option", { value: item.id, text: labelFn(item) }));
    }
    node.value = prev;
  };

  refill("#f-modality", t("all_modalities"), tax.modalities, (x) =>
    state.lang === "zh" ? zh.modalities?.[x.id]?.name || x.name : x.name,
  );
  refill("#f-scale", t("all_scales"), tax.scale_regimes, (x) =>
    state.lang === "zh" ? zh.scale_regimes?.[x.id]?.label || x.label : `${x.label} (${x.id})`,
  );
  refill("#f-axis", t("any_axis"), tax.optimization_axes, (x) =>
    state.lang === "zh" ? zh.optimization_axes?.[x.id]?.name || x.name : x.name,
  );
  refill("#f-tier", t("all_tiers"), tax.evidence_tiers, (x) =>
    state.lang === "zh" ? zh.evidence_tiers?.[x.id]?.name || `${x.short} · ${x.name}` : `${x.short} · ${x.name}`,
  );
  refill("#f-symptom", t("no_symptom"), tax.symptoms, (x) =>
    state.lang === "zh" ? zh.symptoms?.[x.id]?.label || x.label : x.label,
  );
  refill("#f-category", t("all_categories"), tax.categories, (x) => {
    const name = state.lang === "zh" ? zh.categories?.[x.id]?.name || x.name : x.name;
    return `${name} (${state.manifest.category_counts[x.id] ?? 0})`;
  });
}

function initLanguageControls() {
  try {
    const savedLang = localStorage.getItem("pretrain-lang");
    if (savedLang === "en" || savedLang === "zh") state.lang = savedLang;
    const savedGuide = localStorage.getItem("pretrain-ai-guide");
    if (savedGuide === "false") state.aiGuideEnabled = false;
  } catch {}

  for (const b of $$(".lang-switch button[data-lang]")) {
    b.addEventListener("click", async () => {
      const next = b.dataset.lang === "en" ? "en" : "zh";
      if (next === state.lang) return;
      state.lang = next;
      state.labBodies.clear();
      hideGlossaryPopover();
      try {
        localStorage.setItem("pretrain-lang", state.lang);
      } catch {}
      applyStaticTranslations();
      await Promise.all([fetchTechniques(), loadSecondaryCollections()]);
      if (state.selectedId && !$("#detail-view").hidden) {
        await openTechnique(state.selectedId, false);
      }
    });
  }

  const aiBtn = $("#ai-guide-toggle");
  if (aiBtn) {
    aiBtn.addEventListener("click", async () => {
      state.aiGuideEnabled = !state.aiGuideEnabled;
      hideGlossaryPopover();
      try {
        localStorage.setItem("pretrain-ai-guide", String(state.aiGuideEnabled));
      } catch {}
      aiBtn.setAttribute("aria-pressed", String(state.aiGuideEnabled));
      renderTable(state.techniques);
      renderLabs();
      renderRecipesList();
      renderPlaybooksList();
      renderOpenProblemsList();
      if (state.selectedId && !$("#detail-view").hidden) {
        await openTechnique(state.selectedId, false);
      }
    });
  }
}

// --- Command Dock ---
function refreshDockCommand() {
  const active = $(".dock-tabs button[aria-pressed='true']") || $(".dock-tabs button[data-cmd]");
  const promptEl = $("#cmd-prompt");
  const codeEl = $("#cmd-code");
  const cmds = getCommands();
  if (active && cmds[active.dataset.cmd] && promptEl && codeEl) {
    promptEl.textContent = cmds[active.dataset.cmd].prompt;
    codeEl.textContent = cmds[active.dataset.cmd].code;
  }
}

function initDock() {
  const buttons = $$(".dock-tabs button[data-cmd]");
  const promptEl = $("#cmd-prompt");
  const codeEl = $("#cmd-code");
  const copyBtn = $("#copy-cmd");

  refreshDockCommand();

  for (const b of buttons) {
    b.addEventListener("click", () => {
      const cfg = getCommands()[b.dataset.cmd];
      if (!cfg) return;
      promptEl.textContent = cfg.prompt;
      codeEl.textContent = cfg.code;
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === b));
    });
  }

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(codeEl.textContent);
      copyBtn.textContent = t("copied");
      setTimeout(() => {
        copyBtn.textContent = t("copy");
      }, 1200);
    } catch {}
  });
}

// --- View Tabs ---
function openStudioLab(id, updateHash = true) {
  const resolved = resolveLabId(id) || state.activeStudioId || "aux-loss-free-moe-balancing";
  state.activeStudioId = resolved;
  switchView("studio");
  if (updateHash) {
    history.replaceState(null, "", `#studio/${resolved}`);
  }
  const root = $("#studio-root");
  if (root) {
    renderDeepLabStudio(root, resolved, {
      openLab: (nextId) => openStudioLab(nextId, true),
      openTechnique: (techId) => openTechnique(techId),
      exitLab: () => {
        switchView("recipes");
        history.replaceState(null, "", "#recipes");
      },
    });
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function switchView(view) {
  const views = ["techniques", "studio", "stack", "recipes", "labs", "playbooks", "problems", "sources"];
  if (!views.includes(view)) return;
  if (state.activeView === "studio" && view !== "studio") {
    unmountDeepLab();
  }
  state.activeView = view;
  document.body.classList.toggle("view-studio", view === "studio");
  hideGlossaryPopover();
  for (const v of views) {
    const tab = $(`#tab-${v}`);
    const panel = $(`#panel-${v}`);
    const active = v === view;
    if (tab) tab.setAttribute("aria-selected", String(active));
    if (panel) panel.hidden = !active;
  }
  if (view === "studio") {
    const root = $("#studio-root");
    if (root && !root.hasChildNodes()) {
      renderDeepLabStudio(root, state.activeStudioId, {
        openLab: (nextId) => openStudioLab(nextId, true),
        openTechnique: (techId) => openTechnique(techId),
        exitLab: () => {
          switchView("recipes");
          history.replaceState(null, "", "#recipes");
        },
      });
    }
  }
}

function applyHashRoute() {
  const rawHash = window.location.hash.replace(/^#/, "");
  if (rawHash === "studio" || rawHash.startsWith("studio/")) {
    const sub = rawHash.startsWith("studio/") ? decodeURIComponent(rawHash.slice("studio/".length)) : state.activeStudioId;
    openStudioLab(sub, false);
    return;
  }
  if (["stack", "recipes", "labs", "playbooks", "problems", "sources"].includes(rawHash)) {
    switchView(rawHash);
  }
}

function initTabs() {
  for (const btn of $$(".view-tabs [role='tab']")) {
    btn.addEventListener("click", () => {
      if (btn.dataset.view === "studio") {
        openStudioLab(state.activeStudioId, true);
        return;
      }
      switchView(btn.dataset.view);
      if (btn.dataset.view === "techniques") history.replaceState(null, "", "#workbench");
      else history.replaceState(null, "", `#${btn.dataset.view}`);
    });
  }
  for (const link of $$("header nav a[data-nav]")) {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      if (link.dataset.nav === "studio") {
        openStudioLab(state.activeStudioId, true);
        return;
      }
      switchView(link.dataset.nav);
      history.replaceState(null, "", link.getAttribute("href"));
    });
  }
  window.addEventListener("hashchange", applyHashRoute);
  applyHashRoute();
}

// --- Safe Markdown + KaTeX-to-DOM Renderer (no untrusted innerHTML XSS sinks) ---
function renderMathNode(tex, displayMode) {
  const wrapper = el(displayMode ? "div" : "span", { class: displayMode ? "math-display" : "math-inline" });
  if (typeof window !== "undefined" && window.katex && typeof window.katex.render === "function") {
    try {
      window.katex.render(tex, wrapper, { displayMode, throwOnError: false, strict: "ignore" });
      return wrapper;
    } catch {}
  }
  wrapper.append(el("code", { text: tex }));
  return wrapper;
}

function renderMarkdownSafe(md) {
  const frag = document.createDocumentFragment();
  const lines = md.split(/\r?\n/);
  let i = 0;

  function appendInline(parent, text) {
    const tokenRe = /(`[^`]+`|\$\$[^$\n]+\$\$|(?<!\\)\$[^$\n]+?(?<!\\)\$|\[[^\]]+\]\((?:https?:\/\/|\/|#)[^)\s]+\)|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
    let lastIdx = 0;
    for (const m of text.matchAll(tokenRe)) {
      if (m.index > lastIdx) {
        parent.append(document.createTextNode(text.slice(lastIdx, m.index).replace(/\\\$/g, "$")));
      }
      const part = m[0];
      if (part.startsWith("`") && part.endsWith("`")) {
        parent.append(el("code", { text: part.slice(1, -1) }));
      } else if (part.startsWith("$$") && part.endsWith("$$")) {
        parent.append(renderMathNode(part.slice(2, -2).trim(), true));
      } else if (part.startsWith("$") && part.endsWith("$")) {
        parent.append(renderMathNode(part.slice(1, -1), false));
      } else if (part.startsWith("[")) {
        const lm = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (lm) {
          const href = lm[2];
          const external = href.startsWith("http://") || href.startsWith("https://");
          parent.append(
            el("a", {
              href,
              class: "blue",
              ...(external ? { target: "_blank", rel: "noopener noreferrer" } : {}),
              text: lm[1],
            }),
          );
        } else {
          parent.append(document.createTextNode(part));
        }
      } else if (part.startsWith("**") && part.endsWith("**")) {
        const strong = el("strong");
        appendInline(strong, part.slice(2, -2));
        parent.append(strong);
      } else if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
        const em = el("em");
        appendInline(em, part.slice(1, -1));
        parent.append(em);
      }
      lastIdx = m.index + part.length;
    }
    if (lastIdx < text.length) {
      parent.append(document.createTextNode(text.slice(lastIdx).replace(/\\\$/g, "$")));
    }
  }

  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      frag.append(el("pre", {}, el("code", { text: codeLines.join("\n") })));
      continue;
    }
    if (line.trim() === "$$") {
      const mathLines = [];
      i++;
      while (i < lines.length && lines[i].trim() !== "$$") {
        mathLines.push(lines[i]);
        i++;
      }
      i++;
      frag.append(renderMathNode(mathLines.join("\n").trim(), true));
      continue;
    }
    if (/^\$\$[^$]+\$\$$/.test(line.trim())) {
      frag.append(renderMathNode(line.trim().slice(2, -2).trim(), true));
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      const h = el("h2");
      appendInline(h, line.slice(3).trim());
      frag.append(h);
      i++;
      continue;
    }
    if (line.startsWith("### ")) {
      const h = el("h3");
      appendInline(h, line.slice(4).trim());
      frag.append(h);
      i++;
      continue;
    }
    if (line.startsWith("#### ")) {
      const h = el("h4");
      appendInline(h, line.slice(5).trim());
      frag.append(h);
      i++;
      continue;
    }
    if (line.startsWith("> ")) {
      const bq = el("blockquote");
      const bqLines = [];
      while (i < lines.length && lines[i].startsWith("> ")) {
        bqLines.push(lines[i].slice(2));
        i++;
      }
      appendInline(bq, bqLines.join(" "));
      frag.append(bq);
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      const ul = el("ul");
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        const li = el("li");
        appendInline(li, lines[i].replace(/^[-*]\s+/, ""));
        ul.append(li);
        i++;
      }
      frag.append(ul);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const ol = el("ol");
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        const li = el("li");
        appendInline(li, lines[i].replace(/^\d+\.\s+/, ""));
        ol.append(li);
        i++;
      }
      frag.append(ol);
      continue;
    }
    if (line.trim().startsWith("|") && i + 1 < lines.length && /^\|[\s:-]+\|/.test(lines[i + 1].trim())) {
      const parseCells = (row) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());
      const headers = parseCells(line);
      i += 2;
      const tbl = el("table", { class: "prose-table" });
      const thead = el("thead");
      const htr = el("tr");
      for (const h of headers) {
        const th = el("th");
        appendInline(th, h);
        htr.append(th);
      }
      thead.append(htr);
      tbl.append(thead);
      const tbody = el("tbody");
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = parseCells(lines[i]);
        const tr = el("tr");
        for (const c of cells) {
          const td = el("td");
          appendInline(td, c);
          tr.append(td);
        }
        tbody.append(tr);
        i++;
      }
      tbl.append(tbody);
      frag.append(el("div", { class: "prose-table-wrap" }, tbl));
      continue;
    }
    if (line.trim() === "") {
      i++;
      continue;
    }
    const p = el("p");
    appendInline(p, line);
    frag.append(p);
    i++;
  }
  return frag;
}

// --- Meters ---
function renderMeter(containerId, valId, count, total) {
  const box = $(`#${containerId}`);
  const out = $(`#${valId}`);
  box.textContent = "";
  const segs = 12;
  const filled = total > 0 ? Math.round((count / total) * segs) : 0;
  for (let i = 0; i < segs; i++) {
    box.append(el("i", { class: i < filled ? "on" : "" }));
  }
  out.textContent = String(count);
}

function tierBadgeClass(tier) {
  if (tier.startsWith("T1") || tier.startsWith("T2")) return "badge badge-blue";
  if (tier.startsWith("T3") || tier.startsWith("T4")) return "badge badge-warm";
  return "badge badge-rust";
}

function verdictBadgeClass(verdict) {
  if (verdict === "scales-up") return "badge badge-blue";
  if (verdict === "small-scale-only") return "badge badge-rust";
  return "badge badge-warm";
}

function edgeTone(rel) {
  if (rel === "conflicts_with") return "rust";
  if (rel === "requires") return "warm";
  return "blue";
}

// --- Stack Tray ---
function renderStackTray() {
  const tray = $("#stack-tray");
  const btn = $("#run-stack-btn");
  if (!tray || !btn) return;
  tray.textContent = "";
  if (state.stackIds.size === 0) {
    tray.append(el("span", { class: "muted-note", text: t("stack_empty_hint") }));
    btn.disabled = true;
    return;
  }
  btn.disabled = false;
  for (const id of state.stackIds) {
    tray.append(
      el("span", { class: "pill" }, [
        id,
        el("button", {
          type: "button",
          text: "×",
          "aria-label": `Remove ${id}`,
          onclick: () => {
            state.stackIds.delete(id);
            renderStackTray();
            renderTable(state.techniques);
          },
        }),
      ]),
    );
  }
}

// --- Fetch & Render Techniques ---
async function fetchTechniques() {
  const qs = new URLSearchParams();
  const q = $("#q-input").value.trim();
  if (q) qs.set("q", q);
  const filters = [
    ["modality", "#f-modality"],
    ["scale", "#f-scale"],
    ["axis", "#f-axis"],
    ["tier", "#f-tier"],
    ["symptom", "#f-symptom"],
    ["category", "#f-category"],
    ["sort", "#f-sort"],
  ];
  for (const [k, sel] of filters) {
    const val = $(sel).value;
    if (val) qs.set(k, val);
  }

  qs.set("limit", "1000");
  qs.set("lang", state.lang);
  const res = await fetch(apiUrl(`/api/v1/techniques?${qs.toString()}`));
  const data = await res.json();
  state.techniques = data.items;
  $("#results-count").textContent = t("matched_count", data.total);
  renderTable(data.items);

  const t12 = data.items.filter((item) => item.evidence_tier.startsWith("T1") || item.evidence_tier.startsWith("T2")).length;
  const t34 = data.items.filter((item) => item.evidence_tier.startsWith("T3") || item.evidence_tier.startsWith("T4")).length;
  const t5 = data.items.filter((item) => item.evidence_tier.startsWith("T5")).length;
  renderMeter("meter-t12", "meter-t12-val", t12, data.items.length);
  renderMeter("meter-t34", "meter-t34-val", t34, data.items.length);
  renderMeter("meter-t5", "meter-t5-val", t5, data.items.length);
}

function renderTable(items) {
  const tbody = $("#tech-tbody");
  tbody.textContent = "";
  if (items.length === 0) {
    tbody.append(
      el("tr", {}, el("td", { colspan: 7, class: "muted mono", text: t("no_tech_match") })),
    );
    return;
  }

  for (const item of items) {
    const edgeCount =
      (item.edges?.requires?.length ?? 0) +
      (item.edges?.synergizes_with?.length ?? 0) +
      (item.edges?.conflicts_with?.length ?? 0) +
      (item.edges?.evolved_from?.length ?? 0);
    const inStack = state.stackIds.has(item.id);
    const summarySpan = el("span", { class: "row-summary", text: item.summary });

    const tr = el("tr", {}, [
      el("td", {}, [
        el("button", {
          type: "button",
          class: "row-title",
          text: item.name,
          onclick: () => openTechnique(item.id),
        }),
        item.name_en && state.lang === "zh" ? el("span", { class: "name-en-sub", text: item.name_en }) : null,
        summarySpan,
      ]),
      el("td", { class: "mono muted", "data-label": t("th_era"), text: String(item.era) }),
      el("td", { class: "mono muted", "data-label": t("th_category"), text: labelCategory(item.category) }),
      el("td", { "data-label": t("th_verdict") }, el("span", { class: verdictBadgeClass(item.scaling_verdict), text: labelVerdict(item.scaling_verdict) })),
      el("td", { "data-label": t("th_tier") }, el("span", { class: tierBadgeClass(item.evidence_tier), text: item.evidence_tier.split("_")[0] })),
      el("td", { class: "mono muted", "data-label": t("th_graph"), text: `${edgeCount}e · ${item.observation_count}obs` }),
      el("td", { "data-label": t("th_action") }, [
        el("div", { class: "row-actions-stack" }, [
          hasDeepLab(item.id)
            ? el("button", {
                type: "button",
                class: "mini-btn mini-btn-lab",
                text: "✦ 动画研习",
                onclick: () => openStudioLab(item.id),
              })
            : null,
          el("button", {
            type: "button",
            class: inStack ? "mini-btn active" : "mini-btn",
            text: inStack ? t("in_stack") : t("add_stack"),
            onclick: () => {
              if (state.stackIds.has(item.id)) state.stackIds.delete(item.id);
              else state.stackIds.add(item.id);
              renderStackTray();
              renderTable(state.techniques);
            },
          }),
        ]),
      ]),
    ]);
    tbody.append(tr);
  }
}

async function openTechnique(id, scrollIntoView = true) {
  const res = await fetch(apiUrl(`/api/v1/techniques/${encodeURIComponent(id)}?lang=${state.lang}`));
  if (!res.ok) return;
  const item = await res.json();
  state.selectedId = id;
  switchView("techniques");

  const panel = $("#detail-view");
  panel.textContent = "";
  panel.hidden = false;

  const summaryEl = el("p", { class: "muted", text: item.summary });
  annotateGlossaryTerms(summaryEl);

  const head = el("div", { class: "detail-head" }, [
    el("div", {}, [
      el("div", { class: "kicker", text: `${labelCategory(item.category)} · ${item.era} · ${item.rel_path}` }),
      el("h2", { text: item.name }),
      item.name_en && state.lang === "zh" ? el("span", { class: "name-en-sub", text: item.name_en }) : null,
      summaryEl,
      el("div", { class: "detail-tags" }, [
        el("span", { class: tierBadgeClass(item.evidence_tier), text: labelTier(item.evidence_tier) }),
        el("span", { class: verdictBadgeClass(item.scaling_verdict), text: labelVerdict(item.scaling_verdict) }),
        ...(item.blast_radius ? [el("span", { class: "badge", text: labelBlastRadius(item.blast_radius) })] : []),
        ...item.modalities.map((m) => el("span", { class: "badge", text: labelModality(m) })),
        ...item.optimizes.map((a) => el("span", { class: "badge badge-blue", text: `+${labelAxis(a)}` })),
        ...item.trades_off.map((a) => el("span", { class: "badge badge-rust", text: `-${labelAxis(a)}` })),
      ]),
    ]),
    el("button", {
      type: "button",
      class: "mini-btn",
      text: t("close"),
      onclick: () => {
        panel.hidden = true;
        hideGlossaryPopover();
      },
    }),
  ]);

  panel.append(head);

  // Per-entry AI Beginner Guide Card
  const guideCard = renderAiGuideCard(item.ai_guide);
  if (guideCard) panel.append(guideCard);

  // Direct jump banner to Deep-Dive Interactive Visual Lab (Pilot)
  if (hasDeepLab(item.id)) {
    panel.append(
      el("div", { class: "lab-cta-banner" }, [
        el("div", {}, [
          el("strong", { text: "✦ 本条目已上线「AI 动态交互可视化深度研习室」（试点版）" }),
          el("span", { text: "通过动态 SVG / Three.js 3D 实时仿真 + PyTorch 逐行代码与张量形状拆解，彻底吃透底层机制。" }),
        ]),
        el("button", {
          type: "button",
          class: "lab-cta-btn",
          text: "打开交互实验室 →",
          onclick: () => openStudioLab(item.id),
        }),
      ]),
    );
  }

  // Lite-Graph 1-Hop Neighborhood Strip
  const allEdges = [
    ...item.neighborhood.outgoing.map((e) => ({ dir: "→", ...e })),
    ...item.neighborhood.incoming.map((e) => ({ dir: "←", ...e })),
  ];
  const graphStrip = el("div", { class: "graph-strip" }, [
    el("div", { class: "kicker", text: t("graph_neighbors", allEdges.length) }),
    allEdges.length === 0
      ? el("span", { class: "muted-note", text: t("no_edges") })
      : el(
          "div",
          { class: "edge-list" },
          allEdges.map((e) =>
            el(
              "button",
              {
                type: "button",
                class: "edge-chip",
                title: e.name || e.id,
                onclick: () => openTechnique(e.id),
              },
              [
                el("span", { class: edgeTone(e.rel), text: `${e.dir} ${labelEdgeRel(e.rel)}` }),
                el("span", { text: state.lang === "zh" && e.name ? `${e.name} (${e.id})` : e.id }),
              ],
            ),
          ),
        ),
  ]);
  panel.append(graphStrip);

  // Empirical Observations
  if (item.observations?.length) {
    const obsSection = el("div", {}, [
      el("div", { class: "kicker", text: t("observations", item.observations.length) }),
      el(
        "div",
        { class: "obs-list" },
        item.observations.map((o) => {
          const card = el("div", { class: "obs-card" }, [
            el("div", { class: "obs-head" }, [
              el("strong", { text: o.source_label }),
              el("span", {
                class: o.outcome === "positive" ? "badge badge-blue" : o.outcome === "negative" ? "badge badge-rust" : "badge badge-warm",
                text: `${o.outcome} · ${o.metric}`,
              }),
            ]),
            el("div", { class: "obs-delta", "data-outcome": o.outcome, text: o.delta }),
            o.scale
              ? el("div", {
                  class: "mono muted",
                  text: Object.entries(o.scale)
                    .map(([k, v]) => `${k}=${v}`)
                    .join(" · "),
                })
              : null,
            o.notes ? el("p", { style: "margin:6px 0 4px", text: o.notes }) : null,
            el("div", { class: "mono muted" }, [
              el("a", { href: o.source_url, target: "_blank", rel: "noreferrer", class: "blue", text: `${o.locator} ↗` }),
            ]),
          ]);
          annotateGlossaryTerms(card);
          return card;
        }),
      ),
    ]);
    panel.append(obsSection);
  }

  // Markdown Prose + Inline Glossary Highlighting
  const prose = el("div", { class: "prose-body" });
  prose.append(renderMarkdownSafe(item.body));
  annotateGlossaryTerms(prose);
  panel.append(prose);
  if (scrollIntoView) {
    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

// --- Stack Check ---
async function runStackCheck(rawIds) {
  const ids = rawIds
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (ids.length === 0) return;

  const res = await fetch(apiUrl(`/api/v1/graph/check?ids=${encodeURIComponent(ids.join(","))}&lang=${state.lang}`));
  const data = await res.json();
  const out = $("#stack-result");
  out.textContent = "";

  const makeCard = (title, tone, items, emptyText) =>
    el("div", { class: "info-card" }, [
      el("div", { class: `kicker ${tone}`, text: `${title} (${items.length})` }),
      items.length === 0
        ? el("span", { class: "muted-note", text: emptyText })
        : el("ul", {}, items.map((txt) => el("li", { class: "mono", text: txt }))),
    ]);

  out.append(
    makeCard(t("conflicts"), "rust", data.conflicts.map((c) => c.direction), t("no_conflicts")),
    makeCard(
      t("missing_prereqs"),
      "warm",
      data.missing_prerequisites.map((p) => `${p.technique} requires ${p.requires} (${p.requires_name})`),
      t("no_missing_prereqs"),
    ),
    makeCard(t("active_synergies"), "blue", data.active_synergies.map((s) => `${s.a} ↔ ${s.b}`), t("no_synergies")),
    makeCard(
      t("scale_warnings"),
      "warm",
      data.scale_warnings.map((w) => `${w.id} [${labelVerdict(w.verdict)} · ${labelTier(w.evidence_tier)}]`),
      t("no_scale_warnings"),
    ),
  );
  if (data.unknown_ids.length) {
    out.append(makeCard(t("unknown_ids"), "rust", data.unknown_ids, ""));
  }
}

// --- Sources ---
function renderSources() {
  const query = ($("#sources-filter")?.value || "").trim().toLowerCase();
  const host = state.activeSourceHost;

  const filtered = state.sources.filter((s) => {
    if (host && s.host !== host) return false;
    if (!query) return true;
    return (
      s.title.toLowerCase().includes(query) ||
      s.url.toLowerCase().includes(query) ||
      s.host.toLowerCase().includes(query) ||
      (s.technique_ids || []).some((id) => id.toLowerCase().includes(query)) ||
      (s.recipe_ids || []).some((id) => id.toLowerCase().includes(query)) ||
      (s.lab_ids || []).some((id) => id.toLowerCase().includes(query))
    );
  });

  $("#sources-count").textContent = t("sources_count", filtered.length, state.sources.length);

  const list = $("#sources-list");
  list.textContent = "";
  if (filtered.length === 0) {
    list.append(el("div", { class: "info-card muted mono", text: t("no_sources_match") }));
    return;
  }

  for (const s of filtered) {
    const chips = [];
    for (const tid of s.technique_ids || []) {
      chips.push(el("button", { type: "button", class: "badge badge-blue", text: tid, onclick: () => openTechnique(tid) }));
    }
    for (const rid of s.recipe_ids || []) {
      chips.push(el("span", { class: "badge badge-warm", text: `recipe:${rid}` }));
    }
    for (const lid of s.lab_ids || []) {
      chips.push(
        el("button", {
          type: "button",
          class: "badge",
          text: `lab:${lid}`,
          onclick: () => {
            switchView("labs");
            history.replaceState(null, "", "#labs");
            const inp = $("#labs-filter");
            if (inp) {
              inp.value = lid;
              renderLabs();
            }
          },
        }),
      );
    }

    list.append(
      el("article", { class: "info-card" }, [
        el("div", { class: "line" }, [
          el("a", {
            class: "source-link",
            href: s.url,
            target: "_blank",
            rel: "noopener noreferrer",
            text: `${s.title} ↗`,
          }),
          el("div", { class: "detail-tags", style: "margin-top:0" }, [
            el("span", { class: "badge badge-nowrap", text: s.host }),
            el("span", { class: "badge badge-warm badge-nowrap", text: s.kind }),
          ]),
        ]),
        el("span", { class: "source-url", text: s.url }),
        chips.length ? el("div", { class: "detail-tags", style: "margin-top:0" }, chips) : null,
      ]),
    );
  }
}

function renderSourceHostChips() {
  const tray = $("#sources-hosts");
  if (!tray) return;
  tray.textContent = "";
  const counts = new Map();
  for (const s of state.sources) counts.set(s.host, (counts.get(s.host) || 0) + 1);
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const makeChip = (hostVal, label) =>
    el("button", {
      type: "button",
      class: "host-chip",
      "aria-pressed": String(state.activeSourceHost === hostVal),
      text: label,
      onclick: () => {
        state.activeSourceHost = hostVal;
        renderSourceHostChips();
        renderSources();
      },
    });

  tray.append(makeChip("", `${t("all_label")} (${state.sources.length})`));
  for (const [host, count] of sorted) {
    tray.append(makeChip(host, `${host} (${count})`));
  }
}

// --- Labs ---
const LAB_HW_FILTERS = [
  { key: "", labelKey: "all_fleets" },
  { key: "h100", label: "NVIDIA H100/H200" },
  { key: "h800", label: "NVIDIA H800" },
  { key: "gb200", label: "Blackwell GB200" },
  { key: "gh200", label: "Grace Hopper GH200" },
  { key: "tpu", label: "Google TPU" },
  { key: "trainium", label: "AWS Trainium" },
  { key: "mi250x", label: "AMD MI250X" },
  { key: "roce", label: "RoCEv2 / Ethernet" },
  { key: "infiniband", label: "InfiniBand" },
];

function renderLabHwChips() {
  const tray = $("#labs-hw-chips");
  if (!tray) return;
  tray.textContent = "";
  for (const f of LAB_HW_FILTERS) {
    tray.append(
      el("button", {
        type: "button",
        class: "host-chip",
        "aria-pressed": String(state.activeLabHw === f.key),
        text: f.labelKey ? t(f.labelKey) : f.label,
        onclick: () => {
          state.activeLabHw = f.key;
          renderLabHwChips();
          renderLabs();
        },
      }),
    );
  }
}

function renderLabs() {
  const query = ($("#labs-filter")?.value || "").trim().toLowerCase();
  const hwKey = state.activeLabHw;
  const filtered = state.labs.filter((l) => {
    const hwHay = [
      ...l.primary_accelerators,
      ...(l.interconnects || []),
      ...l.hardware_fleet.flatMap((h) => [h.cluster_or_fleet, h.accelerators, h.scale, h.interconnect, ...(h.frameworks || [])]),
    ]
      .join(" ")
      .toLowerCase();
    if (hwKey) {
      if (hwKey === "h100") {
        if (!hwHay.includes("h100") && !hwHay.includes("h200")) return false;
      } else if (!hwHay.includes(hwKey)) {
        return false;
      }
    }
    if (!query) return true;
    const hay = [
      l.id,
      l.name,
      l.name_en || "",
      l.region,
      l.openness,
      l.summary,
      hwHay,
      ...l.flagship_models,
      ...l.signature_techniques,
      ...(l.recipes || []),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(query);
  });

  const countEl = $("#labs-count");
  if (countEl) countEl.textContent = t("labs_count", filtered.length, state.labs.length);

  const list = $("#labs-list");
  if (!list) return;
  list.textContent = "";
  if (filtered.length === 0) {
    list.append(el("div", { class: "info-card muted mono", text: t("no_labs_match") }));
    return;
  }

  for (const l of filtered) {
    const fleetRows = l.hardware_fleet.map((h) =>
      el("tr", {}, [
        el("td", { text: h.cluster_or_fleet }),
        el("td", { text: h.accelerators }),
        el("td", { class: "mono", text: h.scale }),
        el("td", { text: h.interconnect }),
        el("td", { text: (h.models || []).join(", ") }),
        el("td", {}, el("span", { class: tierBadgeClass(h.evidence_tier), text: h.evidence_tier.split("_")[0] })),
      ]),
    );

    const fleetTable = el(
      "div",
      { class: "prose-table-wrap", style: "margin:10px 0" },
      el("table", { class: "prose-table" }, [
        el(
          "thead",
          {},
          el("tr", {}, [
            el("th", { text: t("th_cluster") }),
            el("th", { text: t("th_accel") }),
            el("th", { text: t("th_scale") }),
            el("th", { text: t("th_interconnect") }),
            el("th", { text: t("th_models") }),
            el("th", { text: t("th_tier") }),
          ]),
        ),
        el("tbody", {}, fleetRows),
      ]),
    );

    const dossierBox = el("div", { class: "prose-body", hidden: "", style: "margin-top:12px" });
    const toggleBtn = el("button", {
      type: "button",
      class: "mini-btn",
      text: t("read_dossier"),
      onclick: async () => {
        if (!dossierBox.hidden) {
          dossierBox.hidden = true;
          toggleBtn.textContent = t("read_dossier");
          return;
        }
        toggleBtn.textContent = t("loading");
        const cacheKey = `${state.lang}:${l.id}`;
        let full = state.labBodies.get(cacheKey);
        if (!full) {
          const res = await fetch(apiUrl(`/api/v1/labs/${encodeURIComponent(l.id)}?lang=${state.lang}`));
          full = await res.json();
          state.labBodies.set(cacheKey, full);
        }
        dossierBox.textContent = "";
        dossierBox.append(renderMarkdownSafe(full.body || ""));
        annotateGlossaryTerms(dossierBox);
        if (full.documents?.length) {
          dossierBox.append(
            el("div", { class: "kicker", style: "margin-top:18px", text: t("lab_sub_docs", full.documents.length) }),
          );
          for (const doc of full.documents) {
            const subProse = el("div", { class: "prose-body" });
            subProse.append(renderMarkdownSafe(doc.body || ""));
            annotateGlossaryTerms(subProse);
            const subGuide = renderAiGuideCard(doc.ai_guide);
            dossierBox.append(
              el("div", { class: "obs-card", style: "margin-top:10px" }, [
                el("div", { class: "obs-head" }, [
                  el("strong", { text: doc.title }),
                  el("span", {
                    class: "badge badge-blue",
                    text: `${doc.kind}${doc.year ? ` · ${doc.year}` : ""} · ${doc.rel_path}`,
                  }),
                ]),
                doc.title_en && state.lang === "zh" ? el("span", { class: "name-en-sub", text: doc.title_en }) : null,
                el("p", { class: "muted", style: "margin:6px 0", text: doc.summary }),
                subGuide,
                doc.techniques?.length
                  ? el(
                      "div",
                      { class: "detail-tags", style: "margin-bottom:8px" },
                      doc.techniques.map((tid) =>
                        el("button", { type: "button", class: "badge badge-blue", text: tid, onclick: () => openTechnique(tid) }),
                      ),
                    )
                  : null,
                subProse,
              ]),
            );
          }
        }
        if (full.sources?.length) {
          dossierBox.append(
            el("div", { class: "kicker", style: "margin-top:14px", text: t("verified_sources", full.sources.length) }),
            el(
              "ul",
              {},
              full.sources.map((s) =>
                el("li", {}, [
                  el("a", { href: s.url, target: "_blank", rel: "noopener noreferrer", class: "blue", text: `${s.title} ↗` }),
                  el("span", { class: "mono muted", text: ` [${s.kind}]` }),
                ]),
              ),
            ),
          );
        }
        dossierBox.hidden = false;
        toggleBtn.textContent = t("hide_dossier");
      },
    });

    const summaryEl = el("p", { class: "muted", text: l.summary });
    annotateGlossaryTerms(summaryEl);

    list.append(
      el("article", { class: "info-card" }, [
        el("div", { class: "line" }, [
          el("div", {}, [
            el("div", {
              class: "kicker",
              text: `${l.region} · ${l.openness} · ${l.rel_path}${l.doc_count ? ` · +${l.doc_count} sub-doc${l.doc_count === 1 ? "" : "s"}` : ""}`,
            }),
            el("h3", { style: "margin:4px 0 0", text: l.name }),
            l.name_en && state.lang === "zh" ? el("span", { class: "name-en-sub", text: l.name_en }) : null,
          ]),
          toggleBtn,
        ]),
        summaryEl,
        renderAiGuideCard(l.ai_guide),
        el("div", { class: "detail-tags" }, [
          ...l.primary_accelerators.map((a) => el("span", { class: "badge badge-warm", text: a })),
          ...(l.interconnects || []).map((ic) => el("span", { class: "badge", text: ic })),
        ]),
        fleetTable,
        el("div", { class: "kicker", style: "margin-top:8px", text: t("sig_techniques", l.signature_techniques.length) }),
        el("div", { class: "detail-tags" }, [
          ...l.signature_techniques.map((tid) =>
            el("button", { type: "button", class: "badge badge-blue", text: tid, onclick: () => openTechnique(tid) }),
          ),
          ...(l.recipes || []).map((rid) => el("span", { class: "badge badge-warm", text: `recipe:${rid}` })),
        ]),
        dossierBox,
      ]),
    );
  }
}

function renderRecipesList() {
  const selA = $("#diff-a");
  const selB = $("#diff-b");
  const prevA = selA.value;
  const prevB = selB.value;
  selA.textContent = "";
  selB.textContent = "";
  for (const r of state.recipes) {
    selA.append(el("option", { value: r.id, text: `${r.name} (${r.year})` }));
    selB.append(el("option", { value: r.id, text: `${r.name} (${r.year})` }));
  }
  if (prevA) selA.value = prevA;
  if (prevB) selB.value = prevB;
  else if (state.recipes.length >= 2) selB.selectedIndex = 1;

  const rList = $("#recipes-list");
  rList.textContent = "";
  for (const r of state.recipes) {
    const summaryEl = el("p", { class: "muted", text: r.summary });
    annotateGlossaryTerms(summaryEl);
    rList.append(
      el("article", { class: "info-card" }, [
        el("div", { class: "line" }, [
          el("div", {}, [
            el("h3", { text: r.name }),
            r.name_en && state.lang === "zh" ? el("span", { class: "name-en-sub", text: r.name_en }) : null,
          ]),
          el("span", { class: "mono muted", text: `${r.year} · ${r.params_total} (${r.params_active ?? r.params_total} ${t("active_params")}) · ${r.tokens}` }),
        ]),
        summaryEl,
        renderAiGuideCard(r.ai_guide),
        hasDeepLab(r.id)
          ? el("div", { class: "lab-cta-banner" }, [
              el("div", {}, [
                el("strong", { text: "✦ 本训练配方已上线「PyTorch 训练循环交互拆解实验室」（试点版）" }),
                el("span", { text: "动态拆解 Forward / Loss / Backward / Optimizer 全链路，一键直达 MoE 粒子流与 FP8 3D 离群值仿真。" }),
              ]),
              el("button", {
                type: "button",
                class: "lab-cta-btn",
                text: "打开配方可视化研习 →",
                onclick: () => openStudioLab(r.id),
              }),
            ])
          : null,
        el(
          "div",
          { class: "detail-tags" },
          r.techniques.map((tid) => {
            const hasLab = hasDeepLab(tid);
            return el("button", {
              type: "button",
              class: hasLab ? "badge badge-warm" : "badge badge-blue",
              title: hasLab ? "点击查看详情，支持进入动态交互实验室" : tid,
              text: hasLab ? `✦ ${tid}` : tid,
              onclick: () => openTechnique(tid),
            });
          }),
        ),
      ]),
    );
  }
}

function renderPlaybooksList() {
  const pList = $("#playbooks-list");
  pList.textContent = "";
  for (const p of state.playbooks) {
    const prose = el("div", { class: "prose-body" });
    prose.append(renderMarkdownSafe(p.body));
    annotateGlossaryTerms(prose);
    const summaryEl = el("p", { class: "muted", text: p.summary });
    annotateGlossaryTerms(summaryEl);
    pList.append(
      el("article", { class: "info-card" }, [
        el("div", { class: "kicker", text: `${t("target_scales")} ${p.target_scale_regimes.join(" · ")}` }),
        el("h3", { text: p.name }),
        p.name_en && state.lang === "zh" ? el("span", { class: "name-en-sub", text: p.name_en }) : null,
        summaryEl,
        renderAiGuideCard(p.ai_guide),
        prose,
      ]),
    );
  }
}

function renderOpenProblemsList() {
  const opList = $("#problems-list");
  opList.textContent = "";
  for (const op of state.problems) {
    const prose = el("div", { class: "prose-body" });
    prose.append(renderMarkdownSafe(op.body));
    annotateGlossaryTerms(prose);
    const summaryEl = el("p", { class: "muted", text: op.summary });
    annotateGlossaryTerms(summaryEl);
    opList.append(
      el("article", { class: "info-card" }, [
        el("div", { class: "kicker warm", text: `${op.status} · ${op.modalities.map(labelModality).join(", ")}` }),
        el("h3", { text: op.name }),
        op.name_en && state.lang === "zh" ? el("span", { class: "name-en-sub", text: op.name_en }) : null,
        summaryEl,
        renderAiGuideCard(op.ai_guide),
        prose,
      ]),
    );
  }
}

async function loadSecondaryCollections() {
  const langQs = `?lang=${state.lang}`;
  const [rRes, lRes, pRes, opRes, sRes] = await Promise.all([
    fetch(apiUrl(`/api/v1/recipes${langQs}`)),
    fetch(apiUrl(`/api/v1/labs${langQs}`)),
    fetch(apiUrl(`/api/v1/playbooks${langQs}`)),
    fetch(apiUrl(`/api/v1/open-problems${langQs}`)),
    fetch(apiUrl("/api/v1/sources")),
  ]);
  state.recipes = (await rRes.json()).items;
  state.labs = (await lRes.json()).items;
  state.playbooks = (await pRes.json()).items;
  state.problems = (await opRes.json()).items;
  state.sources = (await sRes.json()).items;

  renderLabHwChips();
  renderLabs();
  renderSourceHostChips();
  renderSources();
  renderRecipesList();
  renderPlaybooksList();
  renderOpenProblemsList();
}

async function runRecipeDiff() {
  const a = $("#diff-a").value;
  const b = $("#diff-b").value;
  if (!a || !b) return;
  const res = await fetch(apiUrl(`/api/v1/recipes/diff?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}&lang=${state.lang}`));
  const d = await res.json();
  const out = $("#diff-output");
  out.textContent = "";
  const chipList = (ids, cls) =>
    el(
      "div",
      { class: "detail-tags" },
      ids.length
        ? ids.map((id) => el("button", { type: "button", class: `badge ${cls}`, text: id, onclick: () => openTechnique(id) }))
        : [el("span", { class: "muted-note", text: t("none") })],
    );

  out.append(
    el("div", { class: "info-card" }, [
      el("div", { class: "kicker blue", text: t("shared_tech", d.shared.length) }),
      chipList(d.shared, "badge-blue"),
    ]),
    el("div", { class: "info-card" }, [
      el("div", { class: "kicker warm", text: t("only_in", d.recipe_a.name, d.only_in_a.length) }),
      chipList(d.only_in_a, "badge-warm"),
    ]),
    el("div", { class: "info-card" }, [
      el("div", { class: "kicker blue", text: t("only_in", d.recipe_b.name, d.only_in_b.length) }),
      chipList(d.only_in_b, "badge-blue"),
    ]),
  );
  if (d.direct_evolutions?.length) {
    out.append(
      el("div", { class: "info-card" }, [
        el("div", { class: "kicker blue", text: t("direct_evo", d.direct_evolutions.length) }),
        el("ul", {}, d.direct_evolutions.map((e) => el("li", { class: "mono", text: `${e.from}  →  ${e.to}` }))),
      ]),
    );
  }
}

function formatStarCount(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(n);
}

async function loadGitHubStars() {
  const countEl = $("#gh-star-count");
  if (!countEl) return;
  const cacheKey = "gh_stars_Sudhendra_pretrain-index";
  try {
    const cached = JSON.parse(sessionStorage.getItem(cacheKey) || "null");
    if (cached && typeof cached.count === "number" && Date.now() - cached.ts < 5 * 60 * 1000) {
      countEl.textContent = formatStarCount(cached.count);
      countEl.hidden = false;
      return;
    }
  } catch {}
  try {
    const res = await fetch("https://api.github.com/repos/Sudhendra/pretrain-index", {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!res.ok) return;
    const data = await res.json();
    if (typeof data.stargazers_count === "number") {
      countEl.textContent = formatStarCount(data.stargazers_count);
      countEl.hidden = false;
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify({ count: data.stargazers_count, ts: Date.now() }));
      } catch {}
    }
  } catch {}
}

// --- Bootstrap ---
async function init() {
  initTheme();
  initLanguageControls();
  initGlossaryPopover();
  initDock();
  initTabs();

  const [manifestRes, glossaryRes] = await Promise.all([
    fetch(apiUrl("/api/v1/manifest.json")),
    fetch(apiUrl("/api/v1/glossary.json")).catch(() => null),
  ]);
  const manifest = await manifestRes.json();
  state.manifest = manifest;

  if (glossaryRes && glossaryRes.ok) {
    try {
      const gData = await glossaryRes.json();
      buildGlossaryIndex(gData.items || []);
    } catch {}
  }

  $("#m-rev").textContent = manifest.version;
  $("#m-tech").textContent = String(manifest.counts.techniques);
  $("#m-edges").textContent = String(manifest.counts.edges);
  $("#m-recipes").textContent = String(manifest.counts.recipes);
  if ($("#m-labs")) $("#m-labs").textContent = String(manifest.counts.labs ?? 0);
  if ($("#m-sources")) $("#m-sources").textContent = String(manifest.counts.sources);

  applyStaticTranslations();

  let timer;
  $("#q-input").addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(fetchTechniques, 120);
  });

  for (const sel of ["#f-modality", "#f-scale", "#f-axis", "#f-tier", "#f-symptom", "#f-category", "#f-sort"]) {
    $(sel).addEventListener("change", fetchTechniques);
  }

  $("#reset-filters").addEventListener("click", () => {
    $("#q-input").value = "";
    for (const sel of ["#f-modality", "#f-scale", "#f-axis", "#f-tier", "#f-symptom", "#f-category"]) {
      $(sel).value = "";
    }
    $("#f-sort").value = "tier";
    fetchTechniques();
  });

  $("#clear-stack").addEventListener("click", () => {
    state.stackIds.clear();
    renderStackTray();
    renderTable(state.techniques);
  });

  $("#run-stack-btn").addEventListener("click", () => {
    const joined = [...state.stackIds].join(", ");
    $("#stack-ids-input").value = joined;
    switchView("stack");
    runStackCheck(joined);
  });

  $("#stack-check-submit").addEventListener("click", () => {
    runStackCheck($("#stack-ids-input").value);
  });

  $("#diff-run").addEventListener("click", runRecipeDiff);
  $("#labs-filter")?.addEventListener("input", renderLabs);
  $("#sources-filter")?.addEventListener("input", renderSources);

  // Keyboard shortcut: "/" focuses search
  window.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
      e.preventDefault();
      $("#q-input").focus();
    }
  });

  await Promise.all([fetchTechniques(), loadSecondaryCollections()]);
  loadGitHubStars();
}

init();
