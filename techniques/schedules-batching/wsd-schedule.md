---
id: wsd-schedule
name: Warmup-Stable-Decay (WSD) Learning Rate Schedule
category: schedules-batching
modalities:
  - modality-agnostic
era: 2024
summary: "Replaces fixed-horizon cosine decay with a linear warmup, an open-ended constant peak-LR stable phase, and a short final cooldown/annealing decay phase (10-20% of tokens), enabling continual extension and rapid data-mix ablation."
optimizes:
  - sample-efficiency
  - compute-efficiency
  - downstream-inference
evidence_tier: T1_replicated_ablation
aliases:
  - WSD
  - Trapezoidal LR Schedule
  - Cooldown / Annealing Schedule
scale_regimes:
  - tiny-speedrun
  - small-mid
  - large
  - frontier
scaling_verdict: scales-up
trades_off: []
blast_radius: config-only
symptoms_addressed:
  - late-stage-plateau
  - hp-transfer-failure
edges:
  requires: []
  synergizes_with:
    - adamw-decoupled
    - muon-optimizer
  conflicts_with: []
  evolved_from:
    - cosine-lr-schedule
observations:
  - source_label: "MiniCPM (Hu et al.)"
    date: "2024-04"
    scale:
      params_total: "0.04B-2.4B"
      tokens: "1T"
      precision: "bf16"
    outcome: positive
    metric: "val_loss"
    delta: "Matched or beat fixed-horizon Cosine LR (compared on 0.036B models) while allowing branching decay checkpoints at any token budget"
    notes: "Showed sharp loss drop during the final 10% decay phase, especially when paired with higher-quality annealing data."
    source_url: "https://arxiv.org/abs/2404.06395"
    locator: "Section 4.1-4.3, Figure 4-5"
  - source_label: "2 OLMo 2 Furious (AllenAI)"
    date: "2025-01"
    scale:
      params_total: "7B-32B"
      tokens: "4T-6T"
      precision: "bf16"
    outcome: positive
    metric: "downstream_benchmarks"
    delta: "Linear cooldown over curated mid-training mix + model souping yielded major math/code/QA lifts"
    notes: "Multiple independent annealing branches can be launched from the same stable checkpoint and averaged (model souping)."
    source_url: "https://arxiv.org/abs/2501.00656"
    locator: "Section 4"
sources:
  - title: "MiniCPM: Unveiling the Potential of Small Language Models with Scalable Training Strategies"
    url: "https://arxiv.org/abs/2404.06395"
    kind: paper
  - title: "2 OLMo 2 Furious"
    url: "https://arxiv.org/abs/2501.00656"
    kind: report
---

## Mechanism

Cosine decay hard-codes the total token horizon `T` before training begins: stopping early leaves you under-decayed, and training longer wastes compute at near-zero LR. WSD decouples training duration from decay by holding LR constant (`lr_max`) after warmup and reserving the final 10–20% of steps for a linear or `1 - sqrt(t)` cooldown to `0` (or `0.01 * lr_max`). Crucially, because the stable checkpoint is horizon-free, teams can fork multiple cheap annealing runs to test high-quality data mixes or extend training indefinitely.

## Minimal Clean-Room Pseudocode

```python
import math

def wsd_lr(step: int, warmup_steps: int, stable_steps: int, decay_steps: int, max_lr: float, min_lr: float = 0.0) -> float:
    if step < warmup_steps:
        return max_lr * (step + 1) / max(1, warmup_steps)
    if step < warmup_steps + stable_steps:
        return max_lr
    t = min(1.0, (step - warmup_steps - stable_steps) / max(1, decay_steps))
    # 1 - sqrt(t) decay (or linear: 1.0 - t)
    return min_lr + (max_lr - min_lr) * (1.0 - math.sqrt(t))
```

## Hyperparameter Knobs & Safe Defaults

- **Decay fraction:** 10%–20% of total tokens. Shorter decays (<5%) under-recover; longer decays converge toward cosine behavior.
- **Decay shape:** `1 - sqrt(t)` and linear-to-zero consistently edge out cosine-tail cooldowns in recent ablations.
- **Data pairing:** Switch to higher-quality / math / code / long-context annealing data during the decay phase for disproportionate downstream gains.

## 100-Step Smoke Test

- Plot LR over the full step schedule before launch; verify step `0 -> warmup_steps` is strictly linear, stable plateau stays flat, and decay reaches `min_lr` cleanly at `total_steps`.

## Tradeoffs, Failure Modes & Scale Behavior

- During the flat stable phase, live validation loss looks noticeably worse than a cosine run at the same intermediate token count; do **not** prematurely abort a WSD run by comparing mid-plateau loss against a decaying cosine curve! Always compare post-cooldown checkpoints.
