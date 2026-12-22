---
id: qk-norm
name: Query-Key Normalization (QK-Norm)
category: attention-mechanisms
modalities:
  - text
  - vision
  - multimodal
era: 2023
summary: "Applies LayerNorm or RMSNorm to Query and Key head projections before the attention dot product to prevent unbounded logit growth and attention entropy collapse at high learning rates and large scale."
optimizes:
  - stability
evidence_tier: T1_replicated_ablation
aliases:
  - QK-LayerNorm
  - QK-RMSNorm
scale_regimes:
  - tiny-speedrun
  - small-mid
  - large
  - frontier
scaling_verdict: scales-up
trades_off:
  - systems-throughput
blast_radius: local-module
symptoms_addressed:
  - logit-explosion
  - loss-spike
  - grad-norm-explosion
edges:
  requires: []
  synergizes_with:
    - z-loss
    - muon-optimizer
    - pre-ln-rmsnorm
  conflicts_with: []
  evolved_from:
    - pre-ln-rmsnorm
observations:
  - source_label: "Scaling Vision Transformers to 22B (Dehghani et al.)"
    date: "2023-02"
    scale:
      params_total: "8B (with/without QK-Norm stability comparison; adopted in the 22B model)"
      precision: "bf16"
    outcome: positive
    metric: "training_stability"
    delta: "Eliminated training divergence caused by extreme attention logits (>1e4) without hurting ImageNet/transfer accuracy"
    notes: "Originally introduced in large-scale ViT pre-training and rapidly adopted across LLM and multimodal stacks."
    source_url: "https://arxiv.org/abs/2302.05442"
    locator: "Section 2 (QK Normalization), Figure 1; Appendix B, Figure 11"
  - source_label: "2 OLMo 2 Furious (AllenAI)"
    date: "2024-12"
    scale:
      params_total: "7B-32B"
      tokens: "4T-6T"
      precision: "bf16"
    outcome: positive
    metric: "loss_spike_rate"
    delta: "Substantially reduced gradient norm spikes and enabled higher stable peak LRs when combined with RMSNorm reordering and z-loss"
    notes: "Applied per-head/full Q and K projections prior to RoPE."
    source_url: "https://arxiv.org/abs/2501.00656"
    locator: "Section 3.3.2, Figure 7"
  - source_label: "modded-nanogpt speedrun (Keller Jordan et al.)"
    date: "2024-10"
    scale:
      params_total: "124M"
      tokens: "10B"
      seq_len: 1024
      precision: "bf16"
    outcome: positive
    metric: "val_loss"
    delta: "Improved convergence stability and allowed higher aggressive learning rates under Muon"
    notes: "Functional parameter-free RMSNorm on Q and K adds minimal overhead at small scale."
    source_url: "https://github.com/KellerJordan/modded-nanogpt"
    locator: "README record log"
sources:
  - title: "Scaling Vision Transformers to 22 Billion Parameters"
    url: "https://arxiv.org/abs/2302.05442"
    kind: paper
  - title: "2 OLMo 2 Furious"
    url: "https://arxiv.org/abs/2501.00656"
    kind: report
  - title: "modded-nanogpt"
    url: "https://github.com/KellerJordan/modded-nanogpt"
    kind: repository
---

## Mechanism

In standard scaled dot-product attention, `Q` and `K` weight norms can drift upward during long runs or under large learning rates, causing `Q K^T / sqrt(d_head)` logits to explode into one-hot softmax distributions (attention entropy collapse) followed by catastrophic gradient spikes. QK-Norm applies LayerNorm or RMSNorm directly to `Q` and `K` (typically per head dimension `d_head` before RoPE, or functionally without learnable affine weights in speedrun setups), bounding pre-softmax dot products.

## Minimal Clean-Room Pseudocode

```python
import torch.nn.functional as F

def apply_qk_norm(q, k, q_norm=None, k_norm=None, eps=1e-6):
    # q, k: [batch, seq, n_heads, head_dim]
    if q_norm is not None:
        q = q_norm(q)
        k = k_norm(k)
    else:
        # Parameter-free RMSNorm variant (common in speedruns)
        q = F.rms_norm(q, (q.size(-1),), eps=eps)
        k = F.rms_norm(k, (k.size(-1),), eps=eps)
    return q, k
```

## Hyperparameter Knobs & Safe Defaults

- **Placement vs RoPE**: Apply QK-Norm *before* RoPE as standard practice (for *unscaled* RMSNorm, norm before/after RoPE is mathematically identical because RoPE is orthogonal; note that a learnable per-dim affine `gamma` applied pre-RoPE breaks exact 2D rotary pair-norm equality unless shared within pairs or applied post-RoPE, though pre-RoPE remains standard).
- **Learnable scale**: Learnable per-head-dim gamma (`nn.RMSNorm(head_dim)`) is standard at `7B+`; parameter-free `F.rms_norm` works well at `<1B` speedrun scale.

## 100-Step Smoke Test

- Log `max(|Q K^T| / sqrt(d_head))` across layers during the first 100 steps; with QK-Norm active, max attention logits should remain tightly bounded (typically `< 20` with learnable `gamma > 1`, or strictly `<= sqrt(d_head)` ≈ `11.3` at `d_head = 128` for unscaled RMSNorm by Cauchy-Schwarz) instead of drifting upward.

## Tradeoffs, Failure Modes & Scale Behavior

- Adds two small memory-bound elementwise norm kernels per layer (~1–3% step overhead unless fused with QKV projection / RoPE).
- Very long-context retrieval can occasionally require slightly sharper attention than parameter-free unit-RMS Q/K allows; learnable per-dim scale gamma solves this cleanly.
