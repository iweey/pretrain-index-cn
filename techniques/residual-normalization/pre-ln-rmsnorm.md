---
id: pre-ln-rmsnorm
name: Pre-LN with RMSNorm
category: residual-normalization
modalities:
  - modality-agnostic
era: 2019
summary: "Places Root Mean Square Normalization (dropping mean re-centering) on the input of each Transformer sub-layer rather than after the residual addition, stabilizing gradient flow and reducing normalization overhead."
optimizes:
  - stability
  - systems-throughput
evidence_tier: T1_replicated_ablation
aliases:
  - RMSNorm
  - Pre-Norm
scale_regimes:
  - tiny-speedrun
  - small-mid
  - large
  - frontier
scaling_verdict: scales-up
trades_off: []
blast_radius: local-module
symptoms_addressed:
  - loss-spike
  - grad-norm-explosion
  - slow-convergence
edges:
  requires: []
  synergizes_with:
    - qk-norm
  conflicts_with: []
  evolved_from:
    - post-ln-and-deepnorm
observations:
  - source_label: "Root Mean Square Layer Normalization (Zhang & Sennrich)"
    date: "2019-10"
    scale:
      params_total: "65M-210M"
      precision: "fp32/fp16"
    outcome: positive
    metric: "wall_clock_step_time"
    delta: "7% to 64% lower running time vs LayerNorm across the paper's models, with comparable task performance"
    notes: "Removes mean subtraction while preserving re-scaling invariance. The 7% end is RMSNorm on the Transformer (Table 4: 6.9% less time per 1k training steps, comparable BLEU); the 64% end is the partial pRMSNorm variant on the order-embedding model (Table 8: 63.9% less time per 0.1k training steps, vs 40.8% for RMSNorm)."
    source_url: "https://arxiv.org/abs/1910.07467"
    locator: "Abstract; Section 6, Tables 2-4, 6, 8, 10"
  - source_label: "2 OLMo 2 Furious (AllenAI)"
    date: "2025-01"
    scale:
      params_total: "7B-32B"
      tokens: "4T-6T"
      precision: "bf16"
    outcome: mixed
    metric: "grad_norm_stability"
    delta: "Compared with pre-attention normalization, RMSNorm on the attention and MLP outputs together with QK-Norm reduced growth and spikes in the gradient L2 norm (spike score 0.108 to 0.069)"
    notes: "Pre-LN alone does not bound attention logit or deep residual growth at multi-trillion scale."
    source_url: "https://arxiv.org/abs/2501.00656"
    locator: "Section 3.3.2, Figure 7"
sources:
  - title: "Root Mean Square Layer Normalization"
    url: "https://arxiv.org/abs/1910.07467"
    kind: paper
  - title: "2 OLMo 2 Furious"
    url: "https://arxiv.org/abs/2501.00656"
    kind: report
---

## Mechanism

Standard Pre-LN applies normalization before each attention and FFN sub-layer so the main residual highway stays an identity path (`x_{l+1} = x_l + F(Norm(x_l))`), preventing vanishing gradients in deep networks without heavy warmup. RMSNorm further simplifies LayerNorm by omitting mean subtraction and scaling solely by the root-mean-square:

```
RMSNorm(x) = (x / sqrt(mean(x^2) + eps)) * gamma
```

## Minimal Clean-Room Pseudocode

```python
import torch
import torch.nn as nn

class RMSNorm(nn.Module):
    def __init__(self, dim: int, eps: float = 1e-6):
        super().__init__()
        self.eps = eps
        self.weight = nn.Parameter(torch.ones(dim))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # Always compute variance in FP32 to prevent BF16/FP16 underflow
        x_fp32 = x.float()
        normed = x_fp32 * torch.rsqrt(x_fp32.pow(2).mean(dim=-1, keepdim=True) + self.eps)
        return (normed * self.weight.float()).to(x.dtype)
```

## Hyperparameter Knobs & Safe Defaults

- `eps`: `1e-5` or `1e-6` (compute reduction in FP32 regardless of activation dtype).
- Exclude 1D RMSNorm `weight` parameters from weight decay.

## 100-Step Smoke Test

- Verify RMSNorm forward/backward runs in FP32 accumulation (`x.float()`) and check that initial sub-layer input RMS stays near `1.0` across all depths.

## Tradeoffs, Failure Modes & Scale Behavior

- Pre-LN allows the residual stream variance to grow with depth `O(L)` in very deep models, which can cause attention logits or late-layer norms to drift; at `7B+`, pair with `qk-norm` or sandwich/post-sublayer normalization.
