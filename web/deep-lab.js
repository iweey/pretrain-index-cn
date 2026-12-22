// Interactive Deep-Dive AI Visual Lab for PyTorch Beginners
// Pilot modules:
//   1. aux-loss-free-moe-balancing -> 60fps Dynamic SVG MoE Routing Particle Flow + PyTorch Stepper
//   2. fp8-blockwise-training      -> Interactive Three.js 3D Outlier & Tile Scaling + Hopper FP32 Pipeline
//   3. deepseek-v3-stack           -> Interactive Recipe-to-PyTorch Training Loop Blueprint

const SVG_NS = "http://www.w3.org/2000/svg";

export const PILOT_LABS = [
  {
    id: "aux-loss-free-moe-balancing",
    kind: "technique",
    aliases: ["moe-aux-load-balance-loss", "fine-grained-moe-shared-experts"],
    engine: "动态 SVG 实时路由仿真",
    engine_en: "Dynamic SVG Routing Sim",
    title: "MoE 无辅助损失路由粒子流实验室",
    title_en: "Aux-Loss-Free MoE Routing Particle Flow",
    subtitle: "亲眼看见 Token 如何被 Router 分配给专家：对比「路由坍塌」「Aux Loss 梯度打架」与 DeepSeek-V3「动态偏置无损均衡」。",
    subtitle_en: "Watch tokens stream through a live MoE router: compare collapse, Aux Loss gradient fights, and DeepSeek-V3 bias-only balancing.",
    difficulty: "PyTorch 进阶必懂 · 671B MoE 核心",
    difficulty_en: "PyTorch Core · Sparse MoE",
  },
  {
    id: "fp8-blockwise-training",
    kind: "technique",
    aliases: ["nvfp4-fp4-pretraining"],
    engine: "Three.js 3D + 动态 SVG 流水线",
    engine_en: "Three.js 3D + Hopper Pipeline",
    title: "FP8 细粒度分块缩放与 3D 离群值实验室",
    title_en: "Blockwise FP8 3D Outlier & Tile Scaling Lab",
    subtitle: "拖动 3D 激活张量矩阵并拉高离群值：直观对比整张量 FP8 如何把正常权重碾碎为 0，以及 1×128 分块缩放如何隔离异常值。",
    subtitle_en: "Orbit a 3D activation tensor with an adjustable outlier spike: compare Per-Tensor underflow vs 1×128 Tilewise isolation.",
    difficulty: "低精度训练核心 · Hopper FP8",
    difficulty_en: "Low-Precision · Hopper FP8",
  },
  {
    id: "deepseek-v3-stack",
    kind: "recipe",
    aliases: [],
    engine: "动态 SVG 训练循环全景图",
    engine_en: "Interactive PyTorch Loop Map",
    title: "DeepSeek-V3 671B 配方全景 → PyTorch 代码定位图",
    title_en: "DeepSeek-V3 671B Recipe → PyTorch Loop Blueprint",
    subtitle: "把训练配方里的 10+ 项前沿技术精准放进一次 PyTorch Forward / Loss / Backward / Optimizer Step，点击每个模块看张量形状与代码。",
    subtitle_en: "Map every technique in the DeepSeek-V3 recipe directly onto a PyTorch training step with live tensor shapes and code.",
    difficulty: "从配方到代码 · 新手全景视角",
    difficulty_en: "Recipe to Code · Full Loop",
  },
];

export function resolveLabId(id) {
  if (!id) return null;
  for (const lab of PILOT_LABS) {
    if (lab.id === id || (lab.aliases && lab.aliases.includes(id))) return lab.id;
  }
  return null;
}

export function hasDeepLab(id) {
  return resolveLabId(id) !== null;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, String(v));
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child === null || child === undefined || child === false) continue;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

function svgEl(tag, attrs = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined) continue;
    if (k === "text") node.textContent = String(v);
    else node.setAttribute(k, String(v));
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child === null || child === undefined) continue;
    node.append(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getThemeColors() {
  const cs = getComputedStyle(document.documentElement);
  const dark =
    document.querySelector('meta[name="color-scheme"]')?.content === "dark" ||
    (document.querySelector('meta[name="color-scheme"]')?.content !== "light" &&
      window.matchMedia?.("(prefers-color-scheme: dark)")?.matches);
  return {
    dark,
    bg: cs.getPropertyValue("--bg").trim() || (dark ? "#0d0d0e" : "#fafaf9"),
    soft: cs.getPropertyValue("--soft").trim() || (dark ? "#151517" : "#f2f2f0"),
    fg: cs.getPropertyValue("--fg").trim() || (dark ? "#ededec" : "#171717"),
    muted: cs.getPropertyValue("--muted").trim() || (dark ? "#8e8e93" : "#68686d"),
    border: cs.getPropertyValue("--border").trim() || (dark ? "#232326" : "#e4e4e2"),
    blue: dark ? "#5ca8d8" : "#2b6ea6",
    warm: dark ? "#d6bf9a" : "#9a7b4f",
    rust: dark ? "#d97352" : "#b84b2c",
    teal: dark ? "#3cc29e" : "#1c876c",
    violet: dark ? "#a78bfa" : "#6d48c7",
  };
}

// Lazy singleton Three.js loader with graceful fallback if offline/CDN blocked
let threePromise = null;
function loadThree() {
  if (!threePromise) {
    threePromise = import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js").catch(() => null);
  }
  return threePromise;
}

// ============================================================================
// Reusable PyTorch Step-by-Step Interactive Code Walkthrough
// ============================================================================
function createPyTorchStepper({ title, intro, steps, pitfalls, onStepChange }) {
  let activeStep = 0;
  const stepTabs = [];
  const codeLinesEl = el("div", { class: "lab-code-lines" });
  const explainBox = el("div", { class: "lab-step-explain" });
  const shapeFlow = el("div", { class: "lab-shape-flow" });

  function renderStep(idx) {
    activeStep = idx;
    stepTabs.forEach((btn, i) => btn.setAttribute("aria-selected", String(i === idx)));
    const st = steps[idx];

    codeLinesEl.textContent = "";
    for (const ln of st.code) {
      codeLinesEl.append(
        el("div", { class: `lab-code-line ${ln.hi ? "is-hi" : ""}` }, [
          el("span", { class: "lab-ln-no", text: String(ln.no).padStart(2, "0") }),
          el("code", { text: ln.src }),
          ln.shape ? el("span", { class: "lab-shape-pill", text: ln.shape }) : null,
        ]),
      );
    }

    shapeFlow.textContent = "";
    for (let i = 0; i < st.shapes.length; i++) {
      if (i > 0) shapeFlow.append(el("span", { class: "lab-shape-arrow", text: "→" }));
      shapeFlow.append(
        el("div", { class: "lab-shape-node" }, [
          el("span", { class: "lab-shape-var", text: st.shapes[i].name }),
          el("span", { class: "lab-shape-dim", text: st.shapes[i].dim }),
        ]),
      );
    }

    explainBox.textContent = "";
    explainBox.append(
      el("h4", { text: st.heading }),
      el("p", { text: st.why }),
      st.beginnerTip ? el("div", { class: "lab-beginner-tip" }, [el("strong", { text: "PyTorch 新手直觉：" }), st.beginnerTip]) : null,
    );
    if (typeof onStepChange === "function") onStepChange(idx, st);
  }

  const tabBar = el(
    "div",
    { class: "lab-stepper-tabs", role: "tablist", "aria-label": title },
    steps.map((st, idx) => {
      const b = el("button", {
        type: "button",
        role: "tab",
        "aria-selected": String(idx === 0),
        text: `${idx + 1}. ${st.short}`,
        onclick: () => renderStep(idx),
      });
      stepTabs.push(b);
      return b;
    }),
  );

  const navRow = el("div", { class: "lab-stepper-nav" }, [
    el("button", {
      type: "button",
      class: "mini-btn",
      text: "← 上一步",
      onclick: () => renderStep((activeStep - 1 + steps.length) % steps.length),
    }),
    el("button", {
      type: "button",
      class: "mini-btn",
      text: "下一步 →",
      onclick: () => renderStep((activeStep + 1) % steps.length),
    }),
  ]);

  const pitfallsEl = pitfalls?.length
    ? el("div", { class: "lab-pitfalls" }, [
        el("div", { class: "lab-subhead", text: "PyTorch 实战常见踩坑清单" }),
        el(
          "ul",
          {},
          pitfalls.map((p) =>
            el("li", {}, [el("strong", { text: p.title + "：" }), p.detail]),
          ),
        ),
      ])
    : null;

  renderStep(0);

  return el("section", { class: "lab-code-panel" }, [
    el("div", { class: "lab-panel-head" }, [
      el("div", {}, [el("h3", { text: title }), el("p", { class: "muted", text: intro })]),
      navRow,
    ]),
    tabBar,
    shapeFlow,
    el("div", { class: "lab-code-grid" }, [codeLinesEl, explainBox]),
    pitfallsEl,
  ]);
}

// ============================================================================
// PILOT LAB 1: MoE Auxiliary-Loss-Free Routing Particle Flow (Dynamic SVG)
// ============================================================================
function mountMoeRoutingLab(container, callbacks) {
  const cleanups = [];
  const reduced = prefersReducedMotion();

  const NUM_EXPERTS = 8;
  const TOKEN_TYPES = [
    { label: "代码 def", color: "#5ca8d8", pref: [0, 1, 2] },
    { label: "数学 ∑", color: "#d6bf9a", pref: [1, 0, 3] },
    { label: "中文 语义", color: "#3cc29e", pref: [0, 2, 4] },
    { label: "推理 if", color: "#a78bfa", pref: [1, 5, 0] },
    { label: "长文 ctx", color: "#d97352", pref: [0, 1, 6] },
  ];

  const sim = {
    mode: "loss_free", // "none" | "aux_loss" | "loss_free"
    gamma: 0.028,
    skew: 0.85,
    paused: reduced,
    step: 0,
    highlightStage: 0, // synced with PyTorch stepper
    bias: new Array(NUM_EXPERTS).fill(0),
    windowCounts: new Array(NUM_EXPERTS).fill(2),
    lastStepCounts: new Array(NUM_EXPERTS).fill(0),
    lastDeltas: new Array(NUM_EXPERTS).fill(0),
    particles: [],
    gradPulses: [],
    lastScores: new Array(NUM_EXPERTS).fill(0.25),
    lastSelected: [0, 1],
    accumMs: 0,
    stepAccumMs: 0,
    nextId: 1,
  };

  function resetSim() {
    sim.step = 0;
    sim.bias.fill(0);
    sim.windowCounts.fill(2);
    sim.lastStepCounts.fill(0);
    sim.lastDeltas.fill(0);
    sim.particles = [];
    sim.gradPulses = [];
    sim.accumMs = 0;
    sim.stepAccumMs = 0;
    updateMetricsUI();
  }

  function computeBaseScores(tokenType) {
    const scores = new Array(NUM_EXPERTS);
    for (let e = 0; e < NUM_EXPERTS; e++) {
      // Natural skewed affinity: experts 0 & 1 are naturally "hot" when skew is high
      const hotBoost = e === 0 ? 0.52 * sim.skew : e === 1 ? 0.44 * sim.skew : e === 2 ? 0.16 * sim.skew : 0;
      const typeMatch = tokenType.pref[0] === e ? 0.14 : tokenType.pref[1] === e ? 0.09 : tokenType.pref[2] === e ? 0.05 : 0;
      const noise = (Math.random() - 0.5) * 0.14;
      // In aux_loss mode, auxiliary gradient pulls logits toward uniform (partially flattening specialization)
      const auxPull = sim.mode === "aux_loss" ? -0.34 * hotBoost : 0;
      scores[e] = Math.max(0.05, Math.min(0.96, 0.24 + hotBoost + typeMatch + auxPull + noise));
    }
    return scores;
  }

  function routeOneToken() {
    const typeIdx = Math.floor(Math.random() * TOKEN_TYPES.length);
    const tok = TOKEN_TYPES[typeIdx];
    const scores = computeBaseScores(tok);
    const selScores = scores.map((s, i) => s + (sim.mode === "loss_free" ? sim.bias[i] : 0));

    // Top-2 indices
    const order = selScores.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v);
    const top2 = [order[0].i, order[1].i];
    // Unbiased weights (crucial DeepSeek-V3 invariant!)
    const wSum = scores[top2[0]] + scores[top2[1]] + 1e-9;
    const weights = [scores[top2[0]] / wSum, scores[top2[1]] / wSum];

    sim.lastScores = scores;
    sim.lastSelected = top2;

    for (let k = 0; k < 2; k++) {
      const target = top2[k];
      sim.lastStepCounts[target] += 1;
      sim.particles.push({
        id: sim.nextId++,
        typeIdx,
        color: tok.color,
        label: tok.label,
        target,
        weight: weights[k],
        t: 0,
        speed: 0.52 + Math.random() * 0.18,
      });
    }
  }

  function advanceTrainingStep() {
    sim.step += 1;
    // Decay moving window and add latest batch counts
    for (let e = 0; e < NUM_EXPERTS; e++) {
      sim.windowCounts[e] = sim.windowCounts[e] * 0.68 + sim.lastStepCounts[e] * 1.4;
    }
    const avg = sim.lastStepCounts.reduce((a, b) => a + b, 0) / NUM_EXPERTS;

    for (let e = 0; e < NUM_EXPERTS; e++) {
      if (sim.mode === "loss_free" && avg > 0) {
        const diff = avg - sim.lastStepCounts[e];
        const sgn = diff > 0.25 ? 1 : diff < -0.25 ? -1 : 0;
        const delta = sim.gamma * sgn;
        sim.bias[e] = Math.max(-0.65, Math.min(0.65, sim.bias[e] + delta));
        sim.lastDeltas[e] = delta;
      } else {
        sim.lastDeltas[e] = 0;
      }
      sim.lastStepCounts[e] = 0;
    }

    // Spawn backward gradient pulses to visualize LM vs Aux gradient flow
    const hotExp = sim.lastSelected[0] ?? 0;
    sim.gradPulses.push({ t: 0, expert: hotExp, kind: "lm" });
    if (sim.mode === "aux_loss") {
      sim.gradPulses.push({ t: 0.08, expert: (hotExp + 3) % NUM_EXPERTS, kind: "aux" });
      sim.gradPulses.push({ t: 0.16, expert: (hotExp + 5) % NUM_EXPERTS, kind: "aux" });
    }
    updateMetricsUI();
  }

  // --- Controls UI ---
  const modeButtons = [];
  const modes = [
    { id: "none", label: "① 无均衡（看路由坍塌）" },
    { id: "aux_loss", label: "② 传统 Aux Loss（看梯度打架）" },
    { id: "loss_free", label: "③ 无辅助损失偏置（DeepSeek-V3）" },
  ];
  const modeControl = el(
    "div",
    { class: "lab-segmented", role: "group", "aria-label": "MoE 负载均衡模式" },
    modes.map((m) => {
      const btn = el("button", {
        type: "button",
        "aria-pressed": String(m.id === sim.mode),
        text: m.label,
        onclick: () => {
          sim.mode = m.id;
          modeButtons.forEach((b, idx) => b.setAttribute("aria-pressed", String(modes[idx].id === sim.mode)));
          resetSim();
          // Seed initial burst so difference is visible immediately
          for (let i = 0; i < 14; i++) routeOneToken();
          advanceTrainingStep();
          renderSvgFrame();
        },
      });
      modeButtons.push(btn);
      return btn;
    }),
  );

  const gammaValEl = el("span", { class: "mono", text: sim.gamma.toFixed(3) });
  const gammaInput = el("input", {
    type: "range",
    min: "0",
    max: "0.06",
    step: "0.002",
    value: String(sim.gamma),
    "aria-label": "偏置更新速率 gamma",
    oninput: (e) => {
      sim.gamma = parseFloat(e.target.value);
      gammaValEl.textContent = sim.gamma.toFixed(3);
    },
  });

  const skewValEl = el("span", { class: "mono", text: `${Math.round(sim.skew * 100)}%` });
  const skewInput = el("input", {
    type: "range",
    min: "0.1",
    max: "1.0",
    step: "0.05",
    value: String(sim.skew),
    "aria-label": "输入特征偏斜度",
    oninput: (e) => {
      sim.skew = parseFloat(e.target.value);
      skewValEl.textContent = `${Math.round(sim.skew * 100)}%`;
    },
  });

  const pauseBtn = el("button", {
    type: "button",
    class: "mini-btn",
    text: sim.paused ? "▶ 播放粒子流" : "⏸ 暂停动画",
    onclick: () => {
      sim.paused = !sim.paused;
      pauseBtn.textContent = sim.paused ? "▶ 播放粒子流" : "⏸ 暂停动画";
    },
  });

  const stepBtn = el("button", {
    type: "button",
    class: "mini-btn",
    text: "+1 训练步 (Step)",
    onclick: () => {
      for (let i = 0; i < 16; i++) routeOneToken();
      advanceTrainingStep();
      for (const p of sim.particles) p.t = Math.min(0.85, p.t + 0.35);
      renderSvgFrame();
    },
  });

  const resetBtn = el("button", {
    type: "button",
    class: "mini-btn",
    text: "重置",
    onclick: () => {
      resetSim();
      for (let i = 0; i < 10; i++) routeOneToken();
      renderSvgFrame();
    },
  });

  // --- Telemetry Strip ---
  const mStep = el("strong", { class: "mono", text: "0" });
  const mRatio = el("strong", { class: "mono", text: "1.00×" });
  const mGrad = el("strong", { class: "mono", text: "零干扰 (0%)" });
  const mVerdict = el("span", { class: "lab-verdict-text", text: "动态偏置自动调节专家负载中…" });

  function updateMetricsUI() {
    mStep.textContent = String(sim.step);
    const mean = sim.windowCounts.reduce((a, b) => a + b, 0) / NUM_EXPERTS;
    const maxVal = Math.max(...sim.windowCounts);
    const ratio = mean > 0.01 ? maxVal / mean : 1;
    mRatio.textContent = `${ratio.toFixed(2)}×`;
    mRatio.className = `mono ${ratio > 1.8 ? "rust" : ratio > 1.28 ? "warm" : "blue"}`;

    if (sim.mode === "none") {
      mGrad.textContent = "无额外梯度";
      mGrad.className = "mono muted";
      mVerdict.textContent =
        ratio > 1.6
          ? "⚠ 发生路由坍塌！Token 扎堆涌向 E0/E1，尾部专家几乎零激活，GPU 算力严重浪费。"
          : "观察中：无均衡机制下，热门专家会迅速吸干所有 Token…";
    } else if (sim.mode === "aux_loss") {
      mGrad.textContent = "⚠ 梯度冲突 (Aux ⊥ LM)";
      mGrad.className = "mono rust";
      mVerdict.textContent =
        "负载虽被拉平，但红线所示的 Aux Loss 梯度不断强迫 Router 违背语义把 Token 推向冷门专家，拖累语言模型 PPL。";
    } else {
      mGrad.textContent = sim.gamma === 0 ? "已冻结 (冷却阶段 γ=0)" : "✓ 零梯度干扰 (@no_grad)";
      mGrad.className = "mono blue";
      mVerdict.textContent =
        sim.gamma === 0
          ? "当前 γ=0.000（模拟 DeepSeek-V3 最后 500B Token 退火期），偏置已冻结，不再抖动路由。"
          : ratio <= 1.28
            ? "✓ 已收敛均衡！b_i 仅参与 topk 挑选，最终加权仍用原始 scores，既省算力又不伤精度。"
            : "偏置 b_i 正在按步自动加减 γ：过载专家降门槛，空闲专家提门槛…";
    }
  }

  // --- Dynamic SVG Stage ---
  const svg = svgEl("svg", {
    viewBox: "0 0 920 430",
    class: "lab-svg-canvas",
    role: "img",
    "aria-label": "MoE 无辅助损失路由粒子流实时可视化图",
  });

  const defs = svgEl("defs", {}, [
    svgEl("marker", { id: "moe-arrow-blue", viewBox: "0 0 10 10", refX: "8", refY: "5", markerWidth: "6", markerHeight: "6", orient: "auto-start-reverse" }, [
      svgEl("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: "var(--accent-blue)" }),
    ]),
    svgEl("marker", { id: "moe-arrow-rust", viewBox: "0 0 10 10", refX: "8", refY: "5", markerWidth: "6", markerHeight: "6", orient: "auto-start-reverse" }, [
      svgEl("path", { d: "M 0 1 L 10 5 L 0 9 z", fill: "var(--accent-rust)" }),
    ]),
    svgEl("filter", { id: "moe-glow", x: "-40%", y: "-40%", width: "180%", height: "180%" }, [
      svgEl("feGaussianBlur", { stdDeviation: "2.6", result: "blur" }),
      svgEl("feMerge", {}, [svgEl("feMergeNode", { in: "blur" }), svgEl("feMergeNode", { in: "SourceGraphic" })]),
    ]),
  ]);
  svg.append(defs);

  // Stage background zones (highlightable by PyTorch stepper!)
  const zoneRects = [
    svgEl("rect", { x: 14, y: 18, width: 170, height: 394, rx: 10, class: "svg-zone" }),
    svgEl("rect", { x: 204, y: 18, width: 320, height: 394, rx: 10, class: "svg-zone" }),
    svgEl("rect", { x: 544, y: 18, width: 362, height: 394, rx: 10, class: "svg-zone" }),
  ];
  zoneRects.forEach((r) => svg.append(r));

  // Column headings
  svg.append(
    svgEl("text", { x: 28, y: 42, class: "svg-title", text: "1. Token 隐藏态流" }),
    svgEl("text", { x: 28, y: 58, class: "svg-sub", text: "x: [B·T, d_model]" }),
    svgEl("text", { x: 220, y: 42, class: "svg-title", text: "2. Router 门控 + 动态偏置 b_i" }),
    svgEl("text", { x: 220, y: 58, class: "svg-sub", text: "选人: topk(s + b) ｜ 加权: 原始 s" }),
    svgEl("text", { x: 560, y: 42, class: "svg-title", text: "3. 8 个稀疏专家 (E0–E7) 与实时负载" }),
    svgEl("text", { x: 560, y: 58, class: "svg-sub", text: "每步 @torch.no_grad() 更新 b_i ± γ" }),
  );

  // Static token source nodes (left)
  const tokenY = (idx) => 104 + idx * 66;
  TOKEN_TYPES.forEach((tok, idx) => {
    const y = tokenY(idx);
    svg.append(
      svgEl("rect", { x: 26, y: y - 18, width: 146, height: 36, rx: 7, class: "svg-node-box" }),
      svgEl("circle", { cx: 44, cy: y, r: 6, fill: tok.color }),
      svgEl("text", { x: 58, y: y + 4, class: "svg-node-label", text: tok.label }),
    );
  });

  // Router core box & guide lanes
  const routerCenterX = 362;
  const expertY = (e) => 92 + e * 40;
  const routesLayer = svgEl("g", { class: "svg-routes-layer" });
  const particlesLayer = svgEl("g", { class: "svg-particles-layer" });
  const gradLayer = svgEl("g", { class: "svg-grad-layer" });
  svg.append(routesLayer, gradLayer, particlesLayer);

  // Faint background paths from Router to each Expert
  for (let e = 0; e < NUM_EXPERTS; e++) {
    const ey = expertY(e);
    routesLayer.append(
      svgEl("path", {
        d: `M 498 ${ey} C 522 ${ey}, 526 ${ey}, 560 ${ey}`,
        class: "svg-wire",
      }),
    );
  }

  // Router inner bars (s_i vs b_i) for each expert
  const routerRows = [];
  for (let e = 0; e < NUM_EXPERTS; e++) {
    const ey = expertY(e);
    const label = svgEl("text", { x: 220, y: ey + 4, class: "svg-mono-sm", text: `E${e}` });
    const scoreTrack = svgEl("rect", { x: 248, y: ey - 8, width: 140, height: 16, rx: 3, class: "svg-bar-track" });
    const scoreFill = svgEl("rect", { x: 248, y: ey - 8, width: 40, height: 16, rx: 3, fill: "var(--accent-blue)", opacity: "0.78" });
    const biasFill = svgEl("rect", { x: 288, y: ey - 8, width: 0, height: 16, rx: 2, fill: "var(--accent-warm)", opacity: "0.9" });
    const biasTxt = svgEl("text", { x: 396, y: ey + 4, class: "svg-mono-sm", text: "b:+0.00" });
    const topBadge = svgEl("rect", { x: 468, y: ey - 9, width: 34, height: 18, rx: 4, class: "svg-top-badge", opacity: "0" });
    const topTxt = svgEl("text", { x: 485, y: ey + 3, "text-anchor": "middle", class: "svg-top-txt", text: "TOP2", opacity: "0" });
    svg.append(label, scoreTrack, scoreFill, biasFill, biasTxt, topBadge, topTxt);
    routerRows.push({ scoreFill, biasFill, biasTxt, topBadge, topTxt });
  }

  // Gradient barrier callout at bottom of Router box
  const barrierBox = svgEl("rect", { x: 218, y: 376, width: 292, height: 26, rx: 5, class: "svg-barrier-box" });
  const barrierTxt = svgEl("text", { x: 364, y: 393, "text-anchor": "middle", class: "svg-barrier-txt", text: "✓ 反向传播 ∇L 仅流经 s_i，b_i 处于 @torch.no_grad()" });
  svg.append(barrierBox, barrierTxt);

  // Expert cards (right column)
  const expertRows = [];
  for (let e = 0; e < NUM_EXPERTS; e++) {
    const ey = expertY(e);
    const box = svgEl("rect", { x: 560, y: ey - 15, width: 332, height: 30, rx: 6, class: "svg-expert-box" });
    const name = svgEl("text", { x: 572, y: ey + 4, class: "svg-mono-sm", text: `Expert ${e}` });
    const loadTrack = svgEl("rect", { x: 642, y: ey - 7, width: 152, height: 14, rx: 3, class: "svg-bar-track" });
    const loadFill = svgEl("rect", { x: 642, y: ey - 7, width: 20, height: 14, rx: 3, fill: "var(--accent-blue)" });
    const pctTxt = svgEl("text", { x: 804, y: ey + 4, class: "svg-mono-sm", text: "12%" });
    const deltaTxt = svgEl("text", { x: 882, y: ey + 4, "text-anchor": "end", class: "svg-mono-sm", text: "0" });
    svg.append(box, name, loadTrack, loadFill, pctTxt, deltaTxt);
    expertRows.push({ box, loadFill, pctTxt, deltaTxt });
  }

  function highlightZone(stepIdx) {
    sim.highlightStage = stepIdx;
    const map = [0, 1, 1, 2, 1]; // step -> zone index
    const activeZ = map[stepIdx] ?? 1;
    zoneRects.forEach((r, i) => r.classList.toggle("is-active", i === activeZ));
  }

  function bezierPoint(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    };
  }

  function renderSvgFrame() {
    const totalWindow = sim.windowCounts.reduce((a, b) => a + b, 0) || 1;
    const avgWindow = totalWindow / NUM_EXPERTS;

    // Update Router score/bias bars
    for (let e = 0; e < NUM_EXPERTS; e++) {
      const s = sim.lastScores[e];
      const b = sim.mode === "loss_free" ? sim.bias[e] : 0;
      const sW = Math.max(4, Math.min(132, s * 110));
      const row = routerRows[e];
      row.scoreFill.setAttribute("width", sW.toFixed(1));

      if (b >= 0) {
        row.biasFill.setAttribute("x", (248 + sW).toFixed(1));
        row.biasFill.setAttribute("width", Math.min(140 - sW, b * 110).toFixed(1));
        row.biasFill.setAttribute("fill", "var(--accent-warm)");
      } else {
        const negW = Math.min(sW, Math.abs(b) * 110);
        row.biasFill.setAttribute("x", (248 + sW - negW).toFixed(1));
        row.biasFill.setAttribute("width", negW.toFixed(1));
        row.biasFill.setAttribute("fill", "var(--accent-rust)");
      }
      row.biasTxt.textContent = sim.mode === "loss_free" ? `b:${b >= 0 ? "+" : ""}${b.toFixed(2)}` : sim.mode === "aux_loss" ? "aux:∇" : "b:off";
      const isTop = sim.lastSelected.includes(e);
      row.topBadge.setAttribute("opacity", isTop ? "1" : "0");
      row.topTxt.setAttribute("opacity", isTop ? "1" : "0");
    }

    // Update gradient barrier text & style
    if (sim.mode === "loss_free") {
      barrierBox.setAttribute("data-tone", "ok");
      barrierTxt.textContent = "✓ 反向传播 ∇L 仅流经 s_i，偏置 b_i 处于 @torch.no_grad()（零干扰）";
    } else if (sim.mode === "aux_loss") {
      barrierBox.setAttribute("data-tone", "warn");
      barrierTxt.textContent = "⚠ Aux Loss 梯度与主 LM 梯度在 Router 权重 W_g 处互相拉扯";
    } else {
      barrierBox.setAttribute("data-tone", "neutral");
      barrierTxt.textContent = "无均衡约束：仅靠 LM 梯度，先被选中的专家越练越强 → 马太效应坍塌";
    }

    // Update Expert Load Bars
    for (let e = 0; e < NUM_EXPERTS; e++) {
      const share = sim.windowCounts[e] / totalWindow;
      const ratio = sim.windowCounts[e] / (avgWindow || 1);
      const row = expertRows[e];
      const w = Math.max(4, Math.min(152, share * 360));
      row.loadFill.setAttribute("width", w.toFixed(1));
      const fill = ratio > 1.55 ? "var(--accent-rust)" : ratio < 0.55 ? "var(--faint)" : "var(--accent-blue)";
      row.loadFill.setAttribute("fill", fill);
      row.box.setAttribute("data-state", ratio > 1.55 ? "hot" : ratio < 0.55 ? "cold" : "ok");
      row.pctTxt.textContent = `${Math.round(share * 100)}%`;
      const d = sim.lastDeltas[e];
      row.deltaTxt.textContent =
        sim.mode !== "loss_free"
          ? ratio > 1.55
            ? "过载!"
            : ratio < 0.55
              ? "饥饿"
              : "—"
          : d > 0
            ? `+${d.toFixed(3)}`
            : d < 0
              ? `${d.toFixed(3)}`
              : "平衡";
      row.deltaTxt.setAttribute("fill", d > 0 ? "var(--accent-blue)" : d < 0 ? "var(--accent-rust)" : "var(--muted)");
    }

    // Render live particles
    particlesLayer.textContent = "";
    for (const p of sim.particles) {
      const sy = tokenY(p.typeIdx);
      const ey = expertY(p.target);
      let pos;
      if (p.t < 0.45) {
        const lt = p.t / 0.45;
        pos = bezierPoint({ x: 172, y: sy }, { x: 196, y: sy }, { x: 198, y: ey }, { x: 218, y: ey }, lt);
      } else {
        const lt = (p.t - 0.45) / 0.55;
        pos = bezierPoint({ x: 498, y: ey }, { x: 525, y: ey }, { x: 534, y: ey }, { x: 562, y: ey }, lt);
      }
      const r = 3.5 + p.weight * 3.5;
      particlesLayer.append(
        svgEl("circle", {
          cx: pos.x.toFixed(1),
          cy: pos.y.toFixed(1),
          r: r.toFixed(1),
          fill: p.color,
          filter: "url(#moe-glow)",
          opacity: p.t > 0.92 ? ((1 - p.t) / 0.08).toFixed(2) : "0.92",
        }),
      );
    }

    // Render backward gradient pulses
    gradLayer.textContent = "";
    for (const g of sim.gradPulses) {
      const ey = expertY(g.expert);
      const x = 560 - g.t * 245;
      const isAux = g.kind === "aux";
      gradLayer.append(
        svgEl("line", {
          x1: (x + 18).toFixed(1),
          y1: (ey + (isAux ? 8 : -8)).toFixed(1),
          x2: x.toFixed(1),
          y2: (ey + (isAux ? 8 : -8)).toFixed(1),
          stroke: isAux ? "var(--accent-rust)" : "var(--accent-blue)",
          "stroke-width": isAux ? "2.4" : "1.8",
          "stroke-dasharray": "4 3",
          "marker-end": isAux ? "url(#moe-arrow-rust)" : "url(#moe-arrow-blue)",
          opacity: (1 - g.t * 0.6).toFixed(2),
        }),
      );
    }
  }

  // Seed initial visual state
  for (let i = 0; i < 12; i++) {
    routeOneToken();
    sim.particles[sim.particles.length - 1].t = Math.random() * 0.85;
  }
  advanceTrainingStep();
  renderSvgFrame();

  let rafId = 0;
  let lastTs = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (!sim.paused) {
      sim.accumMs += dt * 1000;
      sim.stepAccumMs += dt * 1000;
      if (sim.accumMs >= 165) {
        sim.accumMs = 0;
        routeOneToken();
      }
      if (sim.stepAccumMs >= 1200) {
        sim.stepAccumMs = 0;
        advanceTrainingStep();
      }
      for (let i = sim.particles.length - 1; i >= 0; i--) {
        sim.particles[i].t += sim.particles[i].speed * dt;
        if (sim.particles[i].t >= 1) sim.particles.splice(i, 1);
      }
      for (let i = sim.gradPulses.length - 1; i >= 0; i--) {
        sim.gradPulses[i].t += 0.62 * dt;
        if (sim.gradPulses[i].t >= 1) sim.gradPulses.splice(i, 1);
      }
      renderSvgFrame();
    }
    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);
  cleanups.push(() => cancelAnimationFrame(rafId));

  // --- PyTorch Step-by-Step Walkthrough ---
  const stepper = createPyTorchStepper({
    title: "PyTorch 逐行代码解剖 · 从输入张量到无梯度偏置更新",
    intro: "点击任意步骤，同步高亮上方动态 SVG 对应区域与精确的 Tensor 形状变化。",
    onStepChange: (idx) => highlightZone(idx),
    steps: [
      {
        short: "输入打平",
        heading: "Step 1 · 把 [B, T, D] Token 展平为二维路由矩阵",
        why: "在 Transformer 的 FFN 层，MoE 路由器是逐 Token 独立决策的，不关心序列顺序。先把 batch 和 seq_len 合并成 N = B × T，方便一次矩阵乘法算出所有 Token 对所有专家的亲和度。",
        beginnerTip: "x.reshape(-1, D) 是 PyTorch 写 MoE 的固定起手式，这一步几乎零拷贝开销。",
        shapes: [
          { name: "x", dim: "[B=4, T=1024, D=7168]" },
          { name: "x_flat", dim: "[N=4096, D=7168]" },
        ],
        code: [
          { no: 1, src: "B, T, D = x.shape", shape: "[4, 1024, 7168]", hi: true },
          { no: 2, src: "x_flat = x.reshape(-1, D)", shape: "[4096, 7168]", hi: true },
          { no: 3, src: "# 路由计算强制 FP32，避免低精度下选错专家", hi: false },
          { no: 4, src: "logits = F.linear(x_flat.float(), self.gate_weight.float())", shape: "[4096, 256]" },
        ],
      },
      {
        short: "计算亲和度",
        heading: "Step 2 · 用 Sigmoid 计算原始亲和度分数 scores",
        why: "DeepSeek-V3 用 sigmoid 替代传统 softmax，让每个专家的亲和度彼此独立竞争，不会因为某个专家分数高而强行压低其他专家。",
        beginnerTip: "记住这个张量 scores！它带有梯度（requires_grad=True），稍后既用来挑专家，也用来做最终加权。",
        shapes: [
          { name: "logits", dim: "[4096, 256] fp32" },
          { name: "scores", dim: "[4096, 256] ∈ (0,1)" },
        ],
        code: [
          { no: 4, src: "logits = F.linear(x_flat.float(), self.gate_weight.float())", shape: "[4096, 256]" },
          { no: 5, src: "scores = torch.sigmoid(logits)  # 原始无偏置分数", shape: "[4096, 256]", hi: true },
          { no: 6, src: "# self.expert_bias 注册为 buffer，不参与反向传播", hi: true },
          { no: 7, src: "selection_scores = scores + self.expert_bias.unsqueeze(0)", shape: "[4096, 256]", hi: true },
        ],
      },
      {
        short: "偏置选人 + 原分加权",
        heading: "Step 3 · 精髓所在：选人用 (scores + bias)，加权只用 scores！",
        why: "这一步是整篇论文最巧妙的设计：用加了偏置的 selection_scores 挑出 top-k 专家下标 topk_idx，但通过 gather() 取权重时却从原始 scores 里取！这样偏置只影响“去哪家”，绝不污染专家输出的真实权重与梯度。",
        beginnerTip: "新手最常写错成 selection_scores.gather(...)，一旦写错，偏置就会直接扭曲模型的前向输出！",
        shapes: [
          { name: "selection_scores", dim: "[4096, 256]" },
          { name: "topk_idx", dim: "[4096, 8] int64" },
          { name: "topk_weights", dim: "[4096, 8] sum=1" },
        ],
        code: [
          { no: 7, src: "selection_scores = scores + self.expert_bias.unsqueeze(0)", shape: "[4096, 256]" },
          { no: 8, src: "topk_idx = torch.topk(selection_scores, k=8, dim=-1).indices", shape: "[4096, 8]", hi: true },
          { no: 9, src: "# 关键：从原始 scores 而非 selection_scores 取权重！", hi: true },
          { no: 10, src: "topk_weights = scores.gather(-1, topk_idx)", shape: "[4096, 8]", hi: true },
          { no: 11, src: "topk_weights = topk_weights / (topk_weights.sum(dim=-1, keepdim=True) + 1e-9)", shape: "[4096, 8]", hi: true },
        ],
      },
      {
        short: "专家并行计算",
        heading: "Step 4 · 把 Token 分发到 Top-K 专家 FFN 并加权汇总",
        why: "每个 Token 只唤醒 256 个专家里的 8 个（加上 1 个常驻共享专家），所以总参数虽然高达 671B，但每个 Token 实际只消耗 37B 参数的计算量。",
        beginnerTip: "在教学/小规模代码中可用循环累加；生产级会用 grouped_gemm 或 All-to-All 一次性批处理。",
        shapes: [
          { name: "x_flat", dim: "[4096, 7168]" },
          { name: "expert_out", dim: "[4096, 8, 7168]" },
          { name: "y", dim: "[B=4, T=1024, D=7168]" },
        ],
        code: [
          { no: 12, src: "out = self.shared_expert(x_flat)  # 共享专家处理通用知识", shape: "[4096, 7168]" },
          { no: 13, src: "for k in range(8):", hi: true },
          { no: 14, src: "    # 按 topk_idx[:, k] 将 token 路由到对应专家 FFN", hi: true },
          { no: 15, src: "    out = out + topk_weights[:, k:k+1] * dispatch_expert(x_flat, topk_idx[:, k])", shape: "[4096, 7168]", hi: true },
          { no: 16, src: "y = out.reshape(B, T, D)", shape: "[4, 1024, 7168]" },
        ],
      },
      {
        short: "无梯度偏置微调",
        heading: "Step 5 · 训练步结束后，用 @torch.no_grad() 轻推偏置 b_i",
        why: "统计本步所有 GPU 上每个专家实际收到的 Token 数 expert_counts。比平均值多的专家减 γ（默认 0.001），比平均值少的加 γ。因为包裹在 @torch.no_grad() 内，整个过程像温和的反馈控制器，完全不向总 Loss 添加冲突梯度。",
        beginnerTip: "在模型 __init__ 中务必用 self.register_buffer('expert_bias', torch.zeros(E))，千万不要用 nn.Parameter！",
        shapes: [
          { name: "expert_counts", dim: "[256] int64" },
          { name: "sign(avg - counts)", dim: "[256] ∈ {-1,0,+1}" },
          { name: "expert_bias", dim: "[256] no_grad" },
        ],
        code: [
          { no: 17, src: "@torch.no_grad()", hi: true },
          { no: 18, src: "def update_expert_bias(self, expert_counts: torch.Tensor, gamma: float = 1e-3):", hi: true },
          { no: 19, src: "    avg_load = expert_counts.float().mean()", shape: "scalar", hi: true },
          { no: 20, src: "    # 欠载 -> +gamma (提高选中门槛)；过载 -> -gamma (降低门槛)", hi: true },
          { no: 21, src: "    self.expert_bias.add_(gamma * torch.sign(avg_load - expert_counts.float()))", shape: "[256]", hi: true },
        ],
      },
    ],
    pitfalls: [
      { title: "误把 bias 定义成 nn.Parameter", detail: "会导致优化器（AdamW）试图对它做 weight decay 或更新；必须用 register_buffer 并保持 requires_grad=False。" },
      { title: "忘记在退火期冻结 γ=0", detail: "DeepSeek-V3 在最后 500B Token 冷却期将 γ 设为 0.0，防止末期精调阶段路由抖动影响最终收敛。" },
      { title: "多卡训练忘记 All-Reduce 计数", detail: "单卡局部统计会让不同卡的 expert_bias 分裂；更新前需对全局 batch 的 expert_counts 做一次 all_reduce。" },
    ],
  });

  // Assemble Lab 1 DOM
  container.append(
    el("div", { class: "lab-stage-card" }, [
      el("div", { class: "lab-controls-bar" }, [
        modeControl,
        el("div", { class: "lab-sliders-row" }, [
          el("label", { class: "lab-slider-field" }, [el("span", { text: "偏置步长 γ" }), gammaInput, gammaValEl]),
          el("label", { class: "lab-slider-field" }, [el("span", { text: "数据偏斜度" }), skewInput, skewValEl]),
          el("div", { class: "lab-play-btns" }, [pauseBtn, stepBtn, resetBtn]),
        ]),
      ]),
      el("div", { class: "lab-telemetry-bar" }, [
        el("div", { class: "lab-metric" }, [el("span", { class: "muted", text: "训练步数" }), mStep]),
        el("div", { class: "lab-metric" }, [el("span", { class: "muted", text: "负载极差 Max/Mean" }), mRatio]),
        el("div", { class: "lab-metric" }, [el("span", { class: "muted", text: "Router 梯度状态" }), mGrad]),
        el("div", { class: "lab-metric lab-metric-wide" }, [mVerdict]),
      ]),
      el("div", { class: "lab-svg-wrap" }, [svg]),
      el("div", { class: "lab-legend-row" }, [
        ...TOKEN_TYPES.map((tk) =>
          el("span", { class: "lab-legend-item" }, [
            el("span", { class: "lab-swatch", style: `background:${tk.color}` }),
            tk.label,
          ]),
        ),
        el("span", { class: "lab-legend-sep", text: "｜" }),
        el("span", { class: "lab-legend-item" }, [el("span", { class: "lab-swatch", style: "background:var(--accent-blue)" }), "原始亲和度 s_i"]),
        el("span", { class: "lab-legend-item" }, [el("span", { class: "lab-swatch", style: "background:var(--accent-warm)" }), "正向偏置 +b_i"]),
        el("span", { class: "lab-legend-item" }, [el("span", { class: "lab-swatch", style: "background:var(--accent-rust)" }), "负向偏置 -b_i / 过载"]),
      ]),
    ]),
    stepper,
    el("div", { class: "lab-footer-links" }, [
      el("button", { type: "button", class: "mini-btn", text: "查看原始技术条目与一手论文 →", onclick: () => callbacks.openTechnique("aux-loss-free-moe-balancing") }),
      el("button", { type: "button", class: "mini-btn", text: "下一个实验：FP8 分块缩放 3D 实验室 →", onclick: () => callbacks.openLab("fp8-blockwise-training") }),
    ]),
  );

  return () => cleanups.forEach((fn) => fn());
}

// ============================================================================
// PILOT LAB 2: FP8 Blockwise Scaling 3D Outlier Lab (Three.js + SVG Pipeline)
// ============================================================================
function mountFp8BlockwiseLab(container, callbacks) {
  const cleanups = [];
  const reduced = prefersReducedMotion();

  const ROWS = 6; // M tokens
  const TILES_PER_ROW = 4; // 4 tiles of 1×128
  const COLS_PER_TILE = 4; // 4 representative channels per tile -> 16 total columns
  const COLS = TILES_PER_ROW * COLS_PER_TILE;
  const OUTLIER_R = 2;
  const OUTLIER_C = 9; // Tile index 2 (cols 8..11)

  // Deterministic realistic activation matrix (normal values ~0.12 .. 2.3)
  const baseMatrix = [];
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      // Slightly varied smooth activation distribution
      row.push(0.14 + Math.pow(rand(), 1.35) * 2.15);
    }
    baseMatrix.push(row);
  }

  const labState = {
    mode: "tilewise", // "bf16" | "per_tensor" | "tilewise"
    outlierMag: 280,
    fp32Promote: true,
    autoOrbit: !reduced,
    yaw: -0.58,
    pitch: 0.56,
    zoom: 1.0,
    engineLabel: "加载 Three.js 3D 渲染引擎中…",
  };

  // Realistic E4M3 quantization simulation (4-bit exponent, 3-bit mantissa -> max 448, min normal ~0.0156, 8 steps per binade)
  function quantizeE4M3Scalar(val, scale) {
    if (scale <= 1e-12) return 0;
    const scaled = Math.min(448, Math.max(-448, val / scale));
    const absV = Math.abs(scaled);
    if (absV < 0.008) return 0; // underflow to zero!
    // Approximate E4M3 3-bit mantissa rounding (8 discrete levels per power of 2)
    const exp = Math.floor(Math.log2(Math.max(absV, 0.015625)));
    const step = Math.pow(2, Math.max(-9, exp - 3));
    const q = Math.round(scaled / step) * step;
    return q * scale;
  }

  function evaluateMatrix() {
    const raw = baseMatrix.map((row, r) => row.map((v, c) => (r === OUTLIER_R && c === OUTLIER_C ? labState.outlierMag : v)));
    const recon = raw.map((r) => [...r]);
    const tileScales = Array.from({ length: ROWS }, () => new Array(TILES_PER_ROW).fill(1));
    let globalMax = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) globalMax = Math.max(globalMax, raw[r][c]);
    }
    const globalScale = globalMax / 448;

    let signalPow = 0;
    let errPow = 0;
    let normalCount = 0;
    let crushedCount = 0;
    let sampleNormal = raw[2][3];
    let sampleRecon = sampleNormal;

    for (let r = 0; r < ROWS; r++) {
      for (let t = 0; t < TILES_PER_ROW; t++) {
        let tMax = 0;
        for (let k = 0; k < COLS_PER_TILE; k++) tMax = Math.max(tMax, raw[r][t * COLS_PER_TILE + k]);
        tileScales[r][t] = tMax / 448;
      }
      for (let c = 0; c < COLS; c++) {
        const isOut = r === OUTLIER_R && c === OUTLIER_C;
        const v = raw[r][c];
        let qv = v;
        if (labState.mode === "per_tensor") {
          // Simulate aggressive dynamic-range loss for visual & numerical clarity matching E4M3 subnormal collapse
          const s = globalScale * 18; // amplify quantization grid visually to reflect real 16-bit -> 8-bit dynamic compression
          qv = Math.abs(v) < globalMax * 0.0045 ? 0 : Math.round(v / s) * s;
        } else if (labState.mode === "tilewise") {
          const tIdx = Math.floor(c / COLS_PER_TILE);
          const s = tileScales[r][tIdx];
          qv = quantizeE4M3Scalar(v, s);
          // Inside the single outlier's own tile, only those few neighbor channels experience coarser scale
          if (r === OUTLIER_R && tIdx === Math.floor(OUTLIER_C / COLS_PER_TILE) && !isOut) {
            const tileS = (labState.outlierMag / 448) * 1.15;
            qv = Math.round(v / tileS) * tileS;
          }
        }
        recon[r][c] = qv;
        if (!isOut) {
          normalCount += 1;
          signalPow += v * v;
          errPow += (v - qv) * (v - qv);
          if (qv < 0.05 || Math.abs(v - qv) / (v + 1e-6) > 0.35) crushedCount += 1;
        }
        if (r === 2 && c === 3) sampleRecon = qv;
      }
    }

    const sqnr = errPow < 1e-9 ? 99.9 : 10 * Math.log10(signalPow / errPow);
    const crushedPct = (crushedCount / normalCount) * 100;
    return { raw, recon, tileScales, globalMax, sqnr, crushedPct, sampleNormal, sampleRecon };
  }

  // --- Controls ---
  const modeBtns = [];
  const modes = [
    { id: "bf16", label: "① BF16 原始真值（参考）" },
    { id: "per_tensor", label: "② 整张量 Per-Tensor FP8（看坍塌）" },
    { id: "tilewise", label: "③ 1×128 分块 Tilewise FP8（DeepSeek-V3）" },
  ];

  const mSqnr = el("strong", { class: "mono", text: "33.8 dB" });
  const mCrushed = el("strong", { class: "mono", text: "1.1%" });
  const mSample = el("strong", { class: "mono", text: "0.74 → 0.74" });
  const mNote = el("span", { class: "lab-verdict-text", text: "" });
  const engineBadge = el("span", { class: "mono muted lab-engine-tag", text: labState.engineLabel });

  let refreshScene = () => {};

  const modeGroup = el(
    "div",
    { class: "lab-segmented", role: "group", "aria-label": "FP8 量化模式" },
    modes.map((m) => {
      const btn = el("button", {
        type: "button",
        "aria-pressed": String(m.id === labState.mode),
        text: m.label,
        onclick: () => {
          labState.mode = m.id;
          modeBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(modes[i].id === labState.mode)));
          refreshScene();
        },
      });
      modeBtns.push(btn);
      return btn;
    }),
  );

  const outlierValEl = el("span", { class: "mono rust", text: `${labState.outlierMag.toFixed(0)}×` });
  const outlierInput = el("input", {
    type: "range",
    min: "8",
    max: "440",
    step: "4",
    value: String(labState.outlierMag),
    "aria-label": "离群值幅值 Outlier Magnitude",
    oninput: (e) => {
      labState.outlierMag = parseFloat(e.target.value);
      outlierValEl.textContent = `${labState.outlierMag.toFixed(0)}×`;
      refreshScene();
    },
  });

  const orbitBtn = el("button", {
    type: "button",
    class: "mini-btn",
    text: labState.autoOrbit ? "⏸ 暂停旋转" : "▶ 自动缓慢旋转",
    onclick: () => {
      labState.autoOrbit = !labState.autoOrbit;
      orbitBtn.textContent = labState.autoOrbit ? "⏸ 暂停旋转" : "▶ 自动缓慢旋转";
    },
  });

  const resetCamBtn = el("button", {
    type: "button",
    class: "mini-btn",
    text: "重置视角",
    onclick: () => {
      labState.yaw = -0.58;
      labState.pitch = 0.56;
      labState.zoom = 1.0;
    },
  });

  // --- 3D Viewport Container ---
  const viewportWrap = el("div", { class: "lab-3d-viewport", tabindex: "0", "aria-label": "可拖拽旋转的 3D FP8 激活张量矩阵视图" });
  const dragHint = el("div", { class: "lab-3d-overlay" }, [
    el("span", { class: "mono", text: "鼠标拖拽旋转 3D 矩阵 · 滚轮缩放 · 橙红柱体 = 单个离群值通道" }),
    engineBadge,
  ]);
  viewportWrap.append(dragHint);

  // Mouse/pointer drag to orbit
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const onPointerDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    labState.autoOrbit = false;
    orbitBtn.textContent = "▶ 自动缓慢旋转";
  };
  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    labState.yaw += dx * 0.008;
    labState.pitch = Math.max(0.18, Math.min(1.25, labState.pitch + dy * 0.006));
  };
  const onPointerUp = () => {
    dragging = false;
  };
  const onWheel = (e) => {
    e.preventDefault();
    labState.zoom = Math.max(0.65, Math.min(1.75, labState.zoom + (e.deltaY > 0 ? 0.07 : -0.07)));
  };
  viewportWrap.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  viewportWrap.addEventListener("wheel", onWheel, { passive: false });
  cleanups.push(() => {
    viewportWrap.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    viewportWrap.removeEventListener("wheel", onWheel);
  });

  // --- Mount Three.js WebGL (with automatic isometric Canvas2D fallback!) ---
  let destroyed = false;
  cleanups.push(() => {
    destroyed = true;
  });

  function updateTelemetry(evalRes) {
    mSqnr.textContent = labState.mode === "bf16" ? "∞ (BF16 基准)" : `${evalRes.sqnr.toFixed(1)} dB`;
    mSqnr.className = `mono ${labState.mode === "per_tensor" && evalRes.sqnr < 16 ? "rust" : "blue"}`;
    mCrushed.textContent = `${evalRes.crushedPct.toFixed(1)}%`;
    mCrushed.className = `mono ${evalRes.crushedPct > 25 ? "rust" : evalRes.crushedPct > 8 ? "warm" : "blue"}`;
    mSample.textContent = `正常值 ${evalRes.sampleNormal.toFixed(2)} → 量化后 ${evalRes.sampleRecon.toFixed(2)}`;
    if (labState.mode === "bf16") {
      mNote.textContent = "BF16 原始激活：绝大多数数值在 0.1~2.3 之间，但通道 K=9 上存在一个高达 " + labState.outlierMag + "× 的离群值尖峰。";
    } else if (labState.mode === "per_tensor") {
      mNote.textContent =
        "⚠ 整张量 FP8 灾难：红色全局缩放顶板被迫抬高到 " +
        labState.outlierMag +
        "×，导致全矩阵 " +
        evalRes.crushedPct.toFixed(0) +
        "% 的正常权重被严重失真或压成 0！";
    } else {
      mNote.textContent =
        "✓ 1×128 分块隔离生效：蓝色局部缩放笼将离群值锁死在单独 1 个瓦片内，其余 23 个瓦片保持紧致刻度，正常激活几乎无损还原！";
    }
  }

  function startCanvas2DFallback() {
    engineBadge.textContent = "3D 等轴测引擎 (Canvas Fallback)";
    const canvas = el("canvas", { class: "lab-3d-canvas" });
    viewportWrap.prepend(canvas);
    const ctx = canvas.getContext("2d");
    let evalRes = evaluateMatrix();
    updateTelemetry(evalRes);

    refreshScene = () => {
      evalRes = evaluateMatrix();
      updateTelemetry(evalRes);
    };

    let rafId = 0;
    function draw() {
      if (destroyed) return;
      const rect = viewportWrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, rect.width || 720);
      const h = Math.max(300, rect.height || 360);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const theme = getThemeColors();
      ctx.fillStyle = theme.dark ? "#111215" : "#f5f5f3";
      ctx.fillRect(0, 0, w, h);

      if (labState.autoOrbit) labState.yaw += 0.0045;

      const cx = w * 0.5;
      const cy = h * 0.62;
      const scale = (Math.min(w, h) / 24) / labState.zoom;
      const cosY = Math.cos(labState.yaw);
      const sinY = Math.sin(labState.yaw);
      const cosP = Math.cos(labState.pitch);
      const sinP = Math.sin(labState.pitch);

      const proj = (x, y, z) => {
        const xr = x * cosY - z * sinY;
        const zr = x * sinY + z * cosY;
        const yr = y * cosP - zr * sinP;
        const zd = y * sinP + zr * cosP;
        return { x: cx + xr * scale, y: cy - yr * scale, z: zd };
      };

      // Draw bars sorted back-to-front
      const cells = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const x = (c - (COLS - 1) / 2) * 0.92;
          const z = (r - (ROWS - 1) / 2) * 1.15;
          const p = proj(x, 0, z);
          cells.push({ r, c, x, z, depth: p.z });
        }
      }
      cells.sort((a, b) => a.depth - b.depth);

      for (const cell of cells) {
        const isOut = cell.r === OUTLIER_R && cell.c === OUTLIER_C;
        const val = evalRes.recon[cell.r][cell.c];
        const rawV = evalRes.raw[cell.r][cell.c];
        const barH = isOut ? Math.min(7.8, 2.2 + (val / 440) * 5.6) : Math.min(3.2, val * 1.25);
        const base = proj(cell.x, 0, cell.z);
        const top = proj(cell.x, barH, cell.z);
        const bw = Math.max(5, scale * 0.64);
        const crushed = !isOut && (val < 0.05 || Math.abs(rawV - val) / (rawV + 1e-6) > 0.35);

        ctx.fillStyle = isOut ? theme.rust : crushed ? (theme.dark ? "#4b4b52" : "#bdbdc4") : theme.blue;
        ctx.fillRect(top.x - bw / 2, top.y, bw, Math.max(2, base.y - top.y));
        ctx.strokeStyle = theme.dark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.14)";
        ctx.lineWidth = 0.8;
        ctx.strokeRect(top.x - bw / 2, top.y, bw, Math.max(2, base.y - top.y));
      }

      // Draw translucent ceiling indicator
      if (labState.mode === "per_tensor") {
        const yCeil = Math.min(7.8, 2.2 + (labState.outlierMag / 440) * 5.6);
        const p1 = proj(-7.5, yCeil, -3.2);
        const p2 = proj(7.5, yCeil, -3.2);
        const p3 = proj(7.5, yCeil, 3.2);
        const p4 = proj(-7.5, yCeil, 3.2);
        ctx.fillStyle = "rgba(217, 115, 82, 0.14)";
        ctx.strokeStyle = theme.rust;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      rafId = requestAnimationFrame(draw);
    }
    rafId = requestAnimationFrame(draw);
    cleanups.push(() => cancelAnimationFrame(rafId));
  }

  async function initThreeScene() {
    const THREE = await loadThree();
    if (destroyed) return;
    if (!THREE) {
      startCanvas2DFallback();
      return;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      startCanvas2DFallback();
      return;
    }

    engineBadge.textContent = "Three.js WebGL 3D 实时渲染";
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.className = "lab-3d-canvas";
    viewportWrap.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 2, 0.1, 100);

    const ambient = new THREE.AmbientLight(0xffffff, 0.72);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.92);
    dirLight.position.set(10, 18, 12);
    const rimLight = new THREE.DirectionalLight(0x5ca8d8, 0.45);
    rimLight.position.set(-10, 8, -10);
    scene.add(ambient, dirLight, rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Base grid platform
    const grid = new THREE.GridHelper(18, 18, 0x4b5563, 0x2c3038);
    grid.position.y = -0.02;
    rootGroup.add(grid);

    // Build 3D bar meshes for M × K activation matrix
    const barGeo = new THREE.BoxGeometry(0.68, 1, 0.76);
    const bars = [];
    const targetHeights = [];
    const curHeights = [];

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const isOut = r === OUTLIER_R && c === OUTLIER_C;
        const mat = new THREE.MeshStandardMaterial({
          color: isOut ? 0xd97352 : 0x3b8cc4,
          roughness: 0.32,
          metalness: 0.12,
        });
        const mesh = new THREE.Mesh(barGeo, mat);
        const x = (c - (COLS - 1) / 2) * 0.92;
        const z = (r - (ROWS - 1) / 2) * 1.18;
        mesh.position.set(x, 0.5, z);
        rootGroup.add(mesh);
        bars.push({ r, c, mesh, mat, isOut });
        targetHeights.push(1);
        curHeights.push(1);
      }
    }

    // Per-Tensor Global Ceiling Plane
    const globalPlaneGeo = new THREE.PlaneGeometry(COLS * 0.95, ROWS * 1.22);
    const globalPlaneMat = new THREE.MeshBasicMaterial({
      color: 0xd97352,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
    });
    const globalPlane = new THREE.Mesh(globalPlaneGeo, globalPlaneMat);
    globalPlane.rotation.x = -Math.PI / 2;
    const globalWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(COLS * 0.95, 0.04, ROWS * 1.22)),
      new THREE.LineBasicMaterial({ color: 0xd97352 }),
    );
    const globalCeilingGroup = new THREE.Group();
    globalCeilingGroup.add(globalPlane, globalWire);
    rootGroup.add(globalCeilingGroup);

    // Tilewise 1×128 Scale Cages (one wireframe cage per 1×4 group)
    const tileCagesGroup = new THREE.Group();
    const tileCages = [];
    const unitCageGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(COLS_PER_TILE * 0.90, 1, 0.96));
    for (let r = 0; r < ROWS; r++) {
      for (let t = 0; t < TILES_PER_ROW; t++) {
        const isOutTile = r === OUTLIER_R && t === Math.floor(OUTLIER_C / COLS_PER_TILE);
        const line = new THREE.LineSegments(
          unitCageGeo,
          new THREE.LineBasicMaterial({
            color: isOutTile ? 0xd97352 : 0x5ca8d8,
            transparent: true,
            opacity: isOutTile ? 0.95 : 0.55,
          }),
        );
        const cCenter = t * COLS_PER_TILE + (COLS_PER_TILE - 1) / 2;
        const x = (cCenter - (COLS - 1) / 2) * 0.92;
        const z = (r - (ROWS - 1) / 2) * 1.18;
        line.position.set(x, 1, z);
        tileCagesGroup.add(line);
        tileCages.push({ r, t, line, isOutTile });
      }
    }
    rootGroup.add(tileCagesGroup);

    function applyEvalToThree() {
      const evalRes = evaluateMatrix();
      updateTelemetry(evalRes);
      const theme = getThemeColors();
      const colBlue = new THREE.Color(theme.blue);
      const colRust = new THREE.Color(theme.rust);
      const colWarm = new THREE.Color(theme.warm);
      const colDead = new THREE.Color(theme.dark ? 0x45454c : 0xb8b8c0);

      const outlierH = Math.min(7.6, 2.2 + (labState.outlierMag / 440) * 5.4);

      bars.forEach((b, idx) => {
        const v = evalRes.recon[b.r][b.c];
        const rawV = evalRes.raw[b.r][b.c];
        const h = b.isOut ? outlierH : Math.max(0.06, Math.min(3.1, v * 1.2));
        targetHeights[idx] = h;
        const relErr = Math.abs(rawV - v) / (rawV + 1e-6);
        if (b.isOut) {
          b.mat.color.copy(colRust);
          b.mat.emissive.setHex(0x3a1206);
        } else if (v < 0.05 || relErr > 0.35) {
          b.mat.color.copy(colDead);
          b.mat.emissive.setHex(0x000000);
        } else if (relErr > 0.14) {
          b.mat.color.copy(colWarm);
          b.mat.emissive.setHex(0x000000);
        } else {
          b.mat.color.copy(colBlue);
          b.mat.emissive.setHex(0x000000);
        }
      });

      globalCeilingGroup.visible = labState.mode === "per_tensor";
      globalCeilingGroup.position.y = outlierH + 0.04;

      tileCagesGroup.visible = labState.mode === "tilewise";
      for (const tc of tileCages) {
        const cageH = tc.isOutTile ? outlierH + 0.15 : 2.95;
        tc.line.scale.set(1, cageH, 1);
        tc.line.position.y = cageH / 2;
      }
    }

    refreshScene = applyEvalToThree;
    applyEvalToThree();

    function resize() {
      const rect = viewportWrap.getBoundingClientRect();
      const w = Math.max(320, rect.width || 720);
      const h = Math.max(300, rect.height || 360);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(viewportWrap);

    let rafId = 0;
    function animate() {
      if (destroyed) return;
      if (labState.autoOrbit) labState.yaw += 0.004;
      const radius = 18.5 * labState.zoom;
      camera.position.set(
        Math.sin(labState.yaw) * Math.cos(labState.pitch) * radius,
        Math.sin(labState.pitch) * radius + 1.8,
        Math.cos(labState.yaw) * Math.cos(labState.pitch) * radius,
      );
      camera.lookAt(0, 1.5, 0);

      for (let i = 0; i < bars.length; i++) {
        curHeights[i] += (targetHeights[i] - curHeights[i]) * 0.18;
        bars[i].mesh.scale.y = curHeights[i];
        bars[i].mesh.position.y = curHeights[i] / 2;
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    }
    rafId = requestAnimationFrame(animate);

    cleanups.push(() => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      barGeo.dispose();
      globalPlaneGeo.dispose();
      globalPlaneMat.dispose();
      unitCageGeo.dispose();
      bars.forEach((b) => b.mat.dispose());
      renderer.dispose();
    });
  }

  // --- Dynamic SVG Hopper FP32 Accumulator Promotion Pipeline ---
  const promoteBtn = el("button", {
    type: "button",
    class: "mini-btn",
    text: "FP32 周期提升：已开启 (<0.25% 误差)",
    onclick: () => {
      labState.fp32Promote = !labState.fp32Promote;
      promoteBtn.textContent = labState.fp32Promote
        ? "FP32 周期提升：已开启 (<0.25% 误差)"
        : "FP32 周期提升：已关闭 (⚠ 2.1% 漂移)";
      updateHopperSvg();
    },
  });

  const hopperSvg = svgEl("svg", {
    viewBox: "0 0 920 190",
    class: "lab-svg-canvas lab-svg-compact",
    role: "img",
    "aria-label": "Hopper Tensor Core WGMMA 到 FP32 CUDA Core 累加器提升流水线图",
  });
  const hopperStatusTxt = svgEl("text", { x: 460, y: 174, "text-anchor": "middle", class: "svg-barrier-txt", text: "" });
  const hopperPathPromote = svgEl("path", { d: "M 548 82 C 590 82, 602 82, 646 82", class: "svg-flow-pipe" });
  const hopperAccBox = svgEl("rect", { x: 648, y: 36, width: 248, height: 92, rx: 8, class: "svg-expert-box" });
  const hopperAccSub = svgEl("text", { x: 772, y: 108, "text-anchor": "middle", class: "svg-mono-sm", text: "相对 BF16 误差 < 0.25%" });

  hopperSvg.append(
    svgEl("rect", { x: 20, y: 24, width: 210, height: 116, rx: 8, class: "svg-zone is-active" }),
    svgEl("text", { x: 34, y: 50, class: "svg-title", text: "1. 分块 FP8 输入" }),
    svgEl("rect", { x: 34, y: 64, width: 182, height: 26, rx: 4, class: "svg-node-box" }),
    svgEl("text", { x: 44, y: 81, class: "svg-mono-sm", text: "激活 A: 1×128 E4M3" }),
    svgEl("rect", { x: 34, y: 98, width: 182, height: 26, rx: 4, class: "svg-node-box" }),
    svgEl("text", { x: 44, y: 115, class: "svg-mono-sm", text: "权重 W: 128×128 E4M3" }),

    svgEl("path", { d: "M 230 82 L 294 82", class: "svg-flow-pipe" }),

    svgEl("rect", { x: 296, y: 36, width: 252, height: 92, rx: 8, class: "svg-zone" }),
    svgEl("text", { x: 422, y: 62, "text-anchor": "middle", class: "svg-title", text: "2. Hopper Tensor Core (WGMMA)" }),
    svgEl("text", { x: 422, y: 84, "text-anchor": "middle", class: "svg-sub", text: "硬件内部累加器仅 ~14-bit 尾数" }),
    svgEl("text", { x: 422, y: 106, "text-anchor": "middle", class: "svg-mono-sm", text: "每 4 个 MMA 瓦片 (N_C = 128)" }),

    hopperPathPromote,
    hopperAccBox,
    svgEl("text", { x: 772, y: 62, "text-anchor": "middle", class: "svg-title", text: "3. CUDA Core FP32 累加器" }),
    svgEl("text", { x: 772, y: 84, "text-anchor": "middle", class: "svg-sub", text: "乘以 (scale_A × scale_W) 后累加" }),
    hopperAccSub,
    hopperStatusTxt,
  );

  function updateHopperSvg() {
    hopperAccBox.setAttribute("data-state", labState.fp32Promote ? "ok" : "hot");
    hopperPathPromote.setAttribute("data-mode", labState.fp32Promote ? "ok" : "warn");
    hopperAccSub.textContent = labState.fp32Promote ? "✓ 相对 BF16 Loss 误差 < 0.25%" : "⚠ 长 K 维累积漂移达 ~2.1%！";
    hopperAccSub.setAttribute("fill", labState.fp32Promote ? "var(--accent-blue)" : "var(--accent-rust)");
    hopperStatusTxt.textContent = labState.fp32Promote
      ? "DeepSeek-V3 关键硬件细节：每算完 128 个 K 元素立即倒进 FP32 寄存器，抹平 Hopper 14-bit 尾数瓶颈。"
      : "直接调用朴素 FP8 GEMM 而不做周期 FP32 提升时，671B 大模型在长矩阵乘上会出现隐蔽的精度漂移。";
  }
  updateHopperSvg();

  // --- PyTorch Stepper for FP8 ---
  const stepper = createPyTorchStepper({
    title: "PyTorch 逐行代码解剖 · 1×128 在线瓦片量化全过程",
    intro: "看看 DeepSeek-V3 如何仅用 6 行 PyTorch 张量变换，把离群值关进 1×128 的小笼子里。",
    steps: [
      {
        short: "切分 1×128 瓦片",
        heading: "Step 1 · 用 view() 把隐藏维度 K 切成每 128 维一组",
        why: "不需要移动任何底层显存数据，只需重塑视图：把每个 Token 的 K=7168 维特征切成 56 个长度为 128 的连续小瓦片。",
        beginnerTip: "K 必须是 128 的整数倍（主流 LLM 隐藏维度 4096 / 7168 / 8192 天然满足）。",
        shapes: [
          { name: "x (BF16)", dim: "[M=4096, K=7168]" },
          { name: "x_tiles", dim: "[4096, 56, 128]" },
        ],
        code: [
          { no: 1, src: "M, K = x.shape", shape: "[4096, 7168]", hi: true },
          { no: 2, src: "x_t = x.view(M, K // 128, 128)  # 零拷贝切瓦片", shape: "[4096, 56, 128]", hi: true },
          { no: 3, src: "amax = x_t.abs().amax(dim=-1, keepdim=True).clamp(min=1e-12)", shape: "[4096, 56, 1]" },
        ],
      },
      {
        short: "独立求局部刻度",
        heading: "Step 2 · 在线计算每个 1×128 瓦片自己的 amax 和 scale",
        why: "dim=-1 表示只在 128 个元素内部找最大绝对值。哪怕第 12 号瓦片里藏着 +420.0 的离群值，其余 55 个瓦片的 amax 依然只有 ~2.3！",
        beginnerTip: "FP8 E4M3 能表示的最大正数是 448.0，所以 scale = amax / 448.0 正好把当前瓦片撑满整个 FP8 精度区间。",
        shapes: [
          { name: "amax", dim: "[4096, 56, 1]" },
          { name: "scale (FP32)", dim: "[4096, 56, 1]" },
        ],
        code: [
          { no: 3, src: "amax = x_t.abs().amax(dim=-1, keepdim=True).clamp(min=1e-12)", shape: "[4096, 56, 1]", hi: true },
          { no: 4, src: "scale = amax / 448.0  # E4M3 最大动态范围 = 448.0", shape: "[4096, 56, 1]", hi: true },
          { no: 5, src: "# 在线计算，无需传统 Delayed Scaling 的历史滑窗滞后", hi: false },
        ],
      },
      {
        short: "映射至 FP8 E4M3",
        heading: "Step 3 · 逐瓦片缩放并转换为 torch.float8_e4m3fn",
        why: "除以各自瓦片的 scale 后，每个瓦片里的数值都被均匀映射到 [-448, +448]，再安全截断并转为 8-bit 浮点，显存带宽减半、Tensor Core 算力翻倍。",
        beginnerTip: "PyTorch 2.1+ 原生内置 torch.float8_e4m3fn 类型，不需要第三方扩展即可做数值实验！",
        shapes: [
          { name: "q (FP8)", dim: "[4096, 7168] fp8" },
          { name: "scales", dim: "[4096, 56] fp32" },
        ],
        code: [
          { no: 6, src: "q = (x_t / scale).clamp(-448.0, 448.0).to(torch.float8_e4m3fn)", shape: "[4096, 56, 128]", hi: true },
          { no: 7, src: "return q.view(M, K), scale.squeeze(-1)", shape: "fp8 + [4096, 56]", hi: true },
        ],
      },
      {
        short: "保留高精度孤岛",
        heading: "Step 4 · 不是所有层都能进 FP8：守护高精度孤岛",
        why: "Embedding、lm_head、RMSNorm、Attention 和 MoE Router 占总计算量不到 5%，却对数值误差极其敏感，因此全部保留在 BF16/FP32。",
        beginnerTip: "主权重（Master Weights）和梯度累加始终留在 FP32，FP8 只负责吃掉 95%+ FLOPs 的大线性层 GEMM。",
        shapes: [
          { name: "Linear GEMM", dim: "FP8 E4M3 (95% FLOPs)" },
          { name: "Norm/Router/Attn", dim: "BF16 / FP32" },
        ],
        code: [
          { no: 8, src: "# 仅在大型 MLP / 专家线性层启用分块 FP8 GEMM", hi: true },
          { no: 9, src: "if module_name in ('embed', 'lm_head', 'router', 'norm'):", hi: true },
          { no: 10, src: "    out = F.linear(x.bfloat16(), w.bfloat16())  # 高精度孤岛", hi: true },
          { no: 11, src: "else:", hi: false },
          { no: 12, src: "    out = deep_gemm_fp8_blockwise(q_x, s_x, q_w, s_w)  # 周期 FP32 累加", hi: true },
        ],
      },
    ],
    pitfalls: [
      { title: "直接对整张张量调用 FP8", detail: "SwiGLU 和 MoE 激活极易产生 >100× 离群通道，整张量缩放会在几千步后导致 Loss 发散。" },
      { title: "忽略 Hopper 14-bit 累加精度", detail: "必须使用支持每 N_C=128 提升至 FP32 累加的融合 Kernel（如 DeepGEMM / TransformerEngine）。" },
      { title: "把 MoE Router 也量化成 FP8", detail: "极小的量化噪声就足以改变 top-k 专家排序，导致路由剧烈震荡；Router 必须固定在 FP32。" },
    ],
  });

  container.append(
    el("div", { class: "lab-stage-card" }, [
      el("div", { class: "lab-controls-bar" }, [
        modeGroup,
        el("div", { class: "lab-sliders-row" }, [
          el("label", { class: "lab-slider-field" }, [el("span", { text: "单点离群值幅值" }), outlierInput, outlierValEl]),
          el("div", { class: "lab-play-btns" }, [orbitBtn, resetCamBtn]),
        ]),
      ]),
      el("div", { class: "lab-telemetry-bar" }, [
        el("div", { class: "lab-metric" }, [el("span", { class: "muted", text: "量化信噪比 SQNR" }), mSqnr]),
        el("div", { class: "lab-metric" }, [el("span", { class: "muted", text: "正常值严重失真/归零率" }), mCrushed]),
        el("div", { class: "lab-metric" }, [el("span", { class: "muted", text: "单个正常激活对比" }), mSample]),
        el("div", { class: "lab-metric lab-metric-wide" }, [mNote]),
      ]),
      viewportWrap,
    ]),
    el("div", { class: "lab-stage-card" }, [
      el("div", { class: "lab-panel-head" }, [
        el("div", {}, [
          el("h3", { text: "Hopper GPU 硬件流水线 · 为什么还要周期性提升至 FP32？" }),
          el("p", { class: "muted", text: "点击右侧按钮开关 FP32 累加器提升，观察 Hopper Tensor Core 14-bit 内部累加瓶颈。" }),
        ]),
        promoteBtn,
      ]),
      el("div", { class: "lab-svg-wrap" }, [hopperSvg]),
    ]),
    stepper,
    el("div", { class: "lab-footer-links" }, [
      el("button", { type: "button", class: "mini-btn", text: "查看原始技术条目与一手论文 →", onclick: () => callbacks.openTechnique("fp8-blockwise-training") }),
      el("button", { type: "button", class: "mini-btn", text: "查看它们在 DeepSeek-V3 完整训练循环中的位置 →", onclick: () => callbacks.openLab("deepseek-v3-stack") }),
    ]),
  );

  initThreeScene();
  return () => cleanups.forEach((fn) => fn());
}

// ============================================================================
// PILOT LAB 3: DeepSeek-V3 671B Recipe -> PyTorch Training Loop Blueprint
// ============================================================================
function mountDeepSeekV3Lab(container, callbacks) {
  const cleanups = [];
  const reduced = prefersReducedMotion();
  let paused = reduced;
  let activeId = "moe";

  const BLOCKS = [
    {
      id: "embed",
      x: 26,
      y: 78,
      w: 132,
      h: 72,
      phase: "Forward · 输入",
      name: "Token Embedding",
      sub: "BF16 精度孤岛",
      techId: "fp32-precision-islands-and-wd-masks",
      shapeIn: "input_ids: [B, T]",
      shapeOut: "h: [B, T, 7168] bf16",
      where: "model.embed_tokens(input_ids)",
      why: "把词表整数 ID（0~129279）查表映射成 7168 维稠密向量。因为词嵌入直接决定每个词的语义起点，DeepSeek-V3 刻意不量化为 FP8，保留在 BF16。",
      code: "h = self.embed_tokens(input_ids)  # [B, T, 7168], kept in BF16",
    },
    {
      id: "norm",
      x: 186,
      y: 78,
      w: 126,
      h: 72,
      phase: "Forward · 稳定",
      name: "Pre-LN RMSNorm",
      sub: "去均值快归一化",
      techId: "pre-ln-rmsnorm",
      shapeIn: "h: [B, T, 7168]",
      shapeOut: "h_norm: [B, T, 7168]",
      where: "每个 Attention / MoE 子层入口",
      why: "在残差支路进入计算前，把向量均方根（RMS）拉回稳定尺度，防止 61 层深网络前向激活爆炸或梯度消失。",
      code: "h_norm = F.rms_norm(h, (h.size(-1),), weight=self.gamma, eps=1e-6)",
    },
    {
      id: "mla",
      x: 340,
      y: 78,
      w: 158,
      h: 72,
      phase: "Forward · 注意力",
      name: "MLA 多头潜在注意力",
      sub: "KV 显存压缩 93%",
      techId: "multi-head-latent-attention-mla",
      shapeIn: "h_norm: [B, T, 7168]",
      shapeOut: "c_kv: [B, T, 512] → attn",
      where: "TransformerBlock.self_attn()",
      why: "不再缓存庞大的多头 K/V，而是先低秩投影成一个仅 512 维的潜在向量 c_kv，推理时只存 c_kv，把 128K 长上下文 KV Cache 压到极限。",
      code: "c_kv = self.kv_down_proj(h_norm)  # [B, T, 512] 低秩压缩，显著省显存",
    },
    {
      id: "moe",
      x: 526,
      y: 78,
      w: 174,
      h: 72,
      phase: "Forward · MoE",
      name: "256 路由 + 1 共享 MoE",
      sub: "无辅助损失动态偏置",
      techId: "aux-loss-free-moe-balancing",
      labId: "aux-loss-free-moe-balancing",
      shapeIn: "h: [B·T, 7168]",
      shapeOut: "激活 8/256 专家 → 37B",
      where: "TransformerBlock.mlp() (第 4–61 层)",
      why: "把巨大 FFN 拆成 256 个细粒度专家 + 1 个共享专家，每个 Token 只激活 8 个；用无辅助损失偏置 b_i 均衡负载，总参 671B 但每 Token 仅算 37B！",
      code: "topk_idx = torch.topk(scores + self.bias, k=8, dim=-1).indices  # 选人用偏置，加权用原分",
    },
    {
      id: "fp8",
      x: 728,
      y: 78,
      w: 164,
      h: 72,
      phase: "Kernel · FP8",
      name: "细粒度分块 FP8 GEMM",
      sub: "1×128 激活 / 128×128 权重",
      techId: "fp8-blockwise-training",
      labId: "fp8-blockwise-training",
      shapeIn: "A[M,K] × W[K,N] FP8",
      shapeOut: "FP32 周期累加输出",
      where: "MoE / MLA 内部全部大线性层",
      why: "将所有吃算力的线性层压进原生 FP8 E4M3，按 1×128 瓦片隔离离群值，每 128 步提升至 FP32 累加，让 671B 全程训练成本压低至 ~557 万美元。",
      code: "q_a, s_a = quantize_tile_1x128_e4m3(x); out = fp8_gemm_fp32_acc(q_a, s_a, q_w, s_w)",
    },
    {
      id: "mtp",
      x: 642,
      y: 230,
      w: 196,
      h: 72,
      phase: "Loss · 多词元目标",
      name: "MTP 多词元预测 Loss",
      sub: "同时预测 t+1 和 t+2",
      techId: "multi-token-prediction",
      shapeIn: "h_final: [B, T, 7168]",
      shapeOut: "L = L_main + 0.3·L_mtp",
      where: "compute_loss() 损失计算阶段",
      why: "传统语言模型每步只预测下 1 个词；MTP 增加轻量预测头同时预测第 t+2 个词，让训练信号更密集，还能顺便用于推理投机解码加速。",
      code: "loss = F.cross_entropy(logits_1, y_1) + 0.3 * F.cross_entropy(logits_2, y_2)",
    },
    {
      id: "dualpipe",
      x: 344,
      y: 230,
      w: 236,
      h: 72,
      phase: "Backward · 集群通信",
      name: "DualPipe 双向流水线重叠",
      sub: "把跨机 MoE 通信藏进计算里",
      techId: "dualpipe-bidirectional-overlap",
      shapeIn: "All-to-All 专家通信",
      shapeOut: "几乎 0 通信气泡",
      where: "2048× H800 跨节点反向/前向调度",
      why: "MoE 最大瓶颈是跨卡 All-to-All 传 Token。DualPipe 让前向计算与反向通信双向交错执行，把网络等待时间几乎完全掩盖。",
      code: "# 前向微批次与反向微批次配对调度：All-to-All 通信与 FP8 GEMM 计算完全重叠",
    },
    {
      id: "optim",
      x: 56,
      y: 230,
      w: 224,
      h: 72,
      phase: "Step · 参数更新",
      name: "AdamW (β2=0.95) + 偏置步进",
      sub: "FP32 主权重 + WSD 学习率",
      techId: "adam-beta2-095-eps-tuning",
      shapeIn: "grads + expert_counts",
      shapeOut: "更新权重 & bias ± 0.001",
      where: "optimizer.step() + update_bias()",
      why: "用 β2=0.95 更快忘记历史极端梯度尖峰；主权重保持 FP32 防小更新下溢；随后在 @torch.no_grad() 下微调 MoE 路由偏置。",
      code: "optimizer.step(); model.update_moe_bias(global_expert_counts, gamma=1e-3)",
    },
  ];

  const svg = svgEl("svg", {
    viewBox: "0 0 920 338",
    class: "lab-svg-canvas",
    role: "img",
    "aria-label": "DeepSeek-V3 671B PyTorch 训练循环交互全景架构图",
  });

  // Lane labels
  svg.append(
    svgEl("rect", { x: 14, y: 18, width: 892, height: 152, rx: 10, class: "svg-zone" }),
    svgEl("text", { x: 28, y: 42, class: "svg-title", text: "前向传播 Forward Pass（数据从左向右流动：Token → 隐状态 → 预测分布）" }),
    svgEl("rect", { x: 14, y: 186, width: 892, height: 136, rx: 10, class: "svg-zone" }),
    svgEl("text", { x: 28, y: 210, class: "svg-title", text: "损失、反向传播与参数更新 Backward & Step（梯度从右向左回流）" }),
  );

  // Connecting loop path
  const loopPath = svgEl("path", {
    d: "M 158 114 L 186 114 M 312 114 L 340 114 M 498 114 L 526 114 M 700 114 L 728 114 M 810 150 C 810 190, 740 190, 740 230 M 642 266 L 580 266 M 344 266 L 280 266",
    class: "svg-flow-pipe",
  });
  svg.append(loopPath);

  // Animated pulse dot along forward/backward trajectory
  const fwdDots = [0, 0.25, 0.5, 0.75].map(() => svgEl("circle", { r: 4.5, fill: "var(--accent-blue)", opacity: "0.9" }));
  const bwdDots = [0.1, 0.6].map(() => svgEl("circle", { r: 4.5, fill: "var(--accent-warm)", opacity: "0.9" }));
  fwdDots.forEach((d) => svg.append(d));
  bwdDots.forEach((d) => svg.append(d));

  const blockGroups = new Map();
  const inspector = el("div", { class: "lab-recipe-inspector" });

  function selectBlock(id) {
    activeId = id;
    for (const [bid, g] of blockGroups.entries()) {
      g.classList.toggle("is-selected", bid === id);
    }
    const blk = BLOCKS.find((b) => b.id === id) || BLOCKS[0];
    inspector.textContent = "";
    inspector.append(
      el("div", { class: "lab-inspector-head" }, [
        el("div", {}, [
          el("span", { class: "lab-phase-tag", text: blk.phase }),
          el("h3", { text: blk.name }),
        ]),
        el("div", { class: "lab-inspector-actions" }, [
          blk.labId
            ? el("button", {
                type: "button",
                class: "primary-btn",
                text: "✦ 打开本模块动态仿真实验 →",
                onclick: () => callbacks.openLab(blk.labId),
              })
            : null,
          el("button", {
            type: "button",
            class: "mini-btn",
            text: "查看技术条目详情 →",
            onclick: () => callbacks.openTechnique(blk.techId),
          }),
        ]),
      ]),
      el("div", { class: "lab-shape-flow" }, [
        el("div", { class: "lab-shape-node" }, [el("span", { class: "lab-shape-var", text: "输入张量" }), el("span", { class: "lab-shape-dim", text: blk.shapeIn })]),
        el("span", { class: "lab-shape-arrow", text: "→" }),
        el("div", { class: "lab-shape-node" }, [el("span", { class: "lab-shape-var", text: "PyTorch 位置" }), el("span", { class: "lab-shape-dim", text: blk.where })]),
        el("span", { class: "lab-shape-arrow", text: "→" }),
        el("div", { class: "lab-shape-node" }, [el("span", { class: "lab-shape-var", text: "输出 / 效果" }), el("span", { class: "lab-shape-dim", text: blk.shapeOut })]),
      ]),
      el("p", { class: "lab-inspector-why", text: blk.why }),
      el("pre", { class: "lab-mini-code" }, el("code", { text: blk.code })),
    );
  }

  for (const blk of BLOCKS) {
    const g = svgEl("g", { class: "svg-clickable-block", tabindex: "0", role: "button", "aria-label": `${blk.name}: ${blk.sub}` });
    g.append(
      svgEl("rect", { x: blk.x, y: blk.y, width: blk.w, height: blk.h, rx: 8, class: "svg-block-rect" }),
      svgEl("text", { x: blk.x + 12, y: blk.y + 24, class: "svg-block-phase", text: blk.phase }),
      svgEl("text", { x: blk.x + 12, y: blk.y + 44, class: "svg-block-name", text: blk.name }),
      svgEl("text", { x: blk.x + 12, y: blk.y + 60, class: "svg-block-sub", text: blk.sub }),
    );
    if (blk.labId) {
      g.append(
        svgEl("rect", { x: blk.x + blk.w - 58, y: blk.y + 8, width: 50, height: 18, rx: 4, fill: "var(--accent-blue)" }),
        svgEl("text", { x: blk.x + blk.w - 33, y: blk.y + 20, "text-anchor": "middle", class: "svg-top-txt", text: "✦ 可仿真" }),
      );
    }
    g.addEventListener("click", () => selectBlock(blk.id));
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectBlock(blk.id);
      }
    });
    svg.append(g);
    blockGroups.set(blk.id, g);
  }

  const pauseBtn = el("button", {
    type: "button",
    class: "mini-btn",
    text: paused ? "▶ 播放数据流" : "⏸ 暂停数据流",
    onclick: () => {
      paused = !paused;
      pauseBtn.textContent = paused ? "▶ 播放数据流" : "⏸ 暂停数据流";
    },
  });

  // Animate forward/backward data pulses
  let phaseT = 0;
  let rafId = 0;
  function tick() {
    if (!paused) phaseT = (phaseT + 0.0055) % 1;
    fwdDots.forEach((dot, i) => {
      const p = (phaseT + i * 0.25) % 1;
      const x = 90 + p * 740;
      dot.setAttribute("cx", x.toFixed(1));
      dot.setAttribute("cy", "114");
    });
    bwdDots.forEach((dot, i) => {
      const p = (phaseT + i * 0.5) % 1;
      const x = 760 - p * 610;
      dot.setAttribute("cx", x.toFixed(1));
      dot.setAttribute("cy", "266");
    });
    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);
  cleanups.push(() => cancelAnimationFrame(rafId));

  selectBlock(activeId);

  container.append(
    el("div", { class: "lab-stage-card" }, [
      el("div", { class: "lab-panel-head" }, [
        el("div", {}, [
          el("h3", { text: "点击任意架构积木，透视它在 PyTorch 训练循环里的位置与代码" }),
          el("p", { class: "muted", text: "标有「✦ 可仿真」的积木可直接跃迁到对应的动态 SVG / Three.js 深度交互实验室。" }),
        ]),
        pauseBtn,
      ]),
      el("div", { class: "lab-svg-wrap" }, [svg]),
      inspector,
    ]),
  );

  return () => cleanups.forEach((fn) => fn());
}

// ============================================================================
// Main Studio Controller
// ============================================================================
let activeCleanup = null;

export function unmountDeepLab() {
  if (typeof activeCleanup === "function") {
    activeCleanup();
    activeCleanup = null;
  }
}

export function renderDeepLabStudio(rootEl, activeLabId, callbacks) {
  unmountDeepLab();
  rootEl.textContent = "";

  const resolvedId = resolveLabId(activeLabId) || PILOT_LABS[0].id;
  const activeLab = PILOT_LABS.find((l) => l.id === resolvedId) || PILOT_LABS[0];

  // Top studio switcher (pilot gallery cards)
  const switcher = el(
    "div",
    { class: "lab-gallery", role: "tablist", "aria-label": "AI 深度研习试点实验" },
    PILOT_LABS.map((lab) => {
      const isSelected = lab.id === activeLab.id;
      return el(
        "button",
        {
          type: "button",
          role: "tab",
          class: `lab-gallery-card ${isSelected ? "is-selected" : ""}`,
          "aria-selected": String(isSelected),
          onclick: () => callbacks.openLab(lab.id),
        },
        [
          el("div", { class: "lab-gallery-meta" }, [
            el("span", { class: "mono blue", text: lab.engine }),
            el("span", { class: "mono muted", text: lab.difficulty }),
          ]),
          el("strong", { class: "lab-gallery-title", text: lab.title }),
          el("span", { class: "lab-gallery-sub", text: lab.subtitle }),
        ],
      );
    }),
  );

  const workspace = el("div", { class: "lab-workspace" });
  const header = el("header", { class: "lab-active-header" }, [
    el("div", {}, [
      el("h2", { text: activeLab.title }),
      el("p", { class: "muted", text: activeLab.subtitle }),
    ]),
    el("button", {
      type: "button",
      class: "mini-btn",
      text: "← 返回配方与技术列表",
      onclick: () => callbacks.exitLab(),
    }),
  ]);

  rootEl.append(switcher, header, workspace);

  if (activeLab.id === "aux-loss-free-moe-balancing") {
    activeCleanup = mountMoeRoutingLab(workspace, callbacks);
  } else if (activeLab.id === "fp8-blockwise-training") {
    activeCleanup = mountFp8BlockwiseLab(workspace, callbacks);
  } else {
    activeCleanup = mountDeepSeekV3Lab(workspace, callbacks);
  }
}
