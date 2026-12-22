---
id: fill-in-the-middle-fim
name: Fill-in-the-Middle (FIM) Pre-training Objective
category: data-mixing-curriculum
modalities:
  - text
era: 2022
summary: "Randomly splits a fraction of documents/code files into (Prefix, Middle, Suffix) spans and rearranges them as [PRE] Prefix [SUF] Suffix [MID] Middle <EOS> during autoregressive pre-training, teaching strong infilling and code-completion ability at virtually zero left-to-right perplexity cost."
optimizes:
  - downstream-inference
evidence_tier: T2_single_ablation
aliases:
  - FIM
  - Prefix-Suffix-Middle
  - PSM / SPM Infilling
scale_regimes:
  - small-mid
  - large
  - frontier
scaling_verdict: scales-up
trades_off: []
blast_radius: data-pipeline
symptoms_addressed:
  - val-downstream-mismatch
edges:
  requires: []
  synergizes_with:
    - document-packing-intra-doc-masking
    - bpe-and-vocab-scaling
  conflicts_with: []
  evolved_from: []
observations:
  - source_label: "Efficient Training of Language Models to Fill in the Middle (Bavarian et al., OpenAI)"
    date: "2022-07"
    scale:
      params_total: "50M -> 6.9B"
      tokens: "100B+"
      precision: "fp16/bf16"
    outcome: positive
    metric: "infilling_vs_ltr_perplexity"
    delta: "Established the 'FIM-for-free' property: applying character-level FIM transformation to 50% of training documents unlocked strong code/text infilling with virtually zero degradation to standard left-to-right test loss"
    notes: "Joint PSM+SPM training (FIM rate split evenly between the two formats) showed positive transfer between them (Section 4.3, Table 1). In the code-domain FIM-rate ablation, higher rates improved infilling pass rates while left-to-right test loss showed no noticeable degradation up to a 90% rate and worsened only at 100%; the paper's recommendations (Section 8.1) call any rate between 50% and 90% reasonable."
    source_url: "https://arxiv.org/abs/2207.14255"
    locator: "Section 3-4, Figure 2-5, Table 1; Section 8.1"
sources:
  - title: "Efficient Training of Language Models to Fill in the Middle"
    url: "https://arxiv.org/abs/2207.14255"
    kind: paper
---

## Mechanism

Standard causal pre-training predicts strictly left-to-right, making models helpless at IDE code completion or document editing where both prefix and suffix exist. **FIM** transforms a random fraction `p_fim` of documents *before* tokenization (character-level split, avoiding token-boundary bias):
1. Sample two character split points `0 <= i < j <= len(doc)` → `(prefix, middle, suffix)`.
2. Format using dedicated special sentinel tokens in either **PSM** (`<PRE> prefix <SUF> suffix <MID> middle <EOS>`) or **SPM** (`<PRE> <SUF> suffix <MID> prefix middle <EOS>` — note SPM lets KV-cache prefix reuse work nicely when suffix is fixed!).
3. Train with exact standard autoregressive cross-entropy loss across the rearranged sequence (still predicting every token, including `<EOS>`!).

## Minimal Clean-Room Pseudocode

```python
import random

def fim_transform(text: str, p_fim: float = 0.5, spm_prob: float = 0.5, rng=random) -> str:
    if len(text) < 4 or rng.random() >= p_fim:
        return text
    # Character-level split BEFORE tokenization avoids subword boundary artifacts
    i, j = sorted(rng.sample(range(len(text) + 1), 2))
    pre, mid, suf = text[:i], text[i:j], text[j:]
    if rng.random() < spm_prob:
        return f"<|fim_prefix|><|fim_suffix|>{suf}<|fim_middle|>{pre}{mid}"
    return f"<|fim_prefix|>{pre}<|fim_suffix|>{suf}<|fim_middle|>{mid}"
```

## Hyperparameter Knobs & Safe Defaults

- **Apply at the *document* level (NOT chunk level!):** Splitting packed chunks instead of complete documents creates nonsensical cross-document FIM targets (`document-packing-intra-doc-masking`).
- **Rate `p_fim`:** `0.10–0.50` on code documents in general-purpose frontier LLMs (DeepSeek-V3 used `0.1` PSM FIM on code); `0.50` for code-focused models; mix 50/50 PSM + SPM for maximal prompt flexibility.
- **Line-level / AST-aware FIM (modern code upgrade):** Mixing 50% random character splits with 50% line-boundary or AST-node splits dramatically improves real IDE multi-line infilling accuracy.

## 100-Step Smoke Test

- Inspect 10 formatted FIM samples *after* tokenization to confirm `<|fim_prefix|>`, `<|fim_suffix|>`, and `<|fim_middle|>` are encoded as **single atomic special token IDs** (not fragmented into 5 BPE subwords!) and that `<EOS>` terminates immediately after `middle`.

## Tradeoffs, Failure Modes & Scale Behavior

- Virtually free when kept `<= 50%` on code/text; pushing `p_fim >= 0.90` on non-code prose can slightly degrade long-form left-to-right narrative coherence.
