---
name: Negative Result / Failed Scale Transfer
about: Log a failed ablation, architectural reversal, or technique that did not transfer across scale/hardware
title: "[negative-result] <technique-id>: <brief failure or scale-inversion summary>"
labels: ["negative-result", "observation"]
---

Failed ablations, architectural reversals, and techniques that win at `<500M` but break or vanish at `7B+` are some of the highest-signal contributions in pre-training science. Thank you for logging this honestly.

### Technique & Outcome
- **Existing technique ID (`techniques/<category>/<id>.md`):**
- **Outcome:** `negative` | `mixed` | `neutral`
- **Scale & setup:**
  - `params_total` / `params_active`:
  - `tokens`:
  - `seq_len` / `batch_tokens`:
  - `precision`:
  - `hardware`:

### Observed Failure / Regression
- **Metric & delta (vs. exact baseline):**
- **What went wrong / why it stalled or reversed:**

### Primary Provenance
- **Primary `source_url` (paper, public W&B/run log, GitHub PR/issue, or blog):**
- **Exact `locator` (e.g., Table 4, Section 5.2, PR #317, local-repro):**
