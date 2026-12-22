---
id: example-lab
name: Example Frontier Lab
region: Global
openness: open-weights # open-weights-and-data | open-weights | hybrid | closed-frontier
last_verified: "2026-12-20" # optional YYYY-MM-DD freshness date
primary_accelerators:
  - NVIDIA H100
interconnects:
  - InfiniBand NDR 400G
flagship_models:
  - Example-Model-1 (2025)
summary: Concise 1-2 sentence summary of the lab's pre-training hardware philosophy and signature niche techniques.
hardware_fleet:
  - cluster_or_fleet: Example Cluster
    accelerators: NVIDIA H100 80GB SXM5
    scale: 1,024 GPUs
    interconnect: Quantum-2 400G InfiniBand
    frameworks:
      - Megatron-Core
      - PyTorch FSDP
    models:
      - Example-Model-1
    evidence_tier: T3_production_adopted
signature_techniques:
  - qk-norm
recipes: []
sources:
  - title: Example Technical Report
    url: https://arxiv.org/abs/0000.00000
    kind: paper
---

## Hardware Fleet & Cluster Topology
Document exact publicly confirmed accelerator generations, pod/rack sizes, interconnects (NVLink/ICI/NeuronLink/IB/RoCEv2/Slingshot), storage/checkpoint fabrics, and training frameworks. Explicitly mark undisclosed numbers as undisclosed.

## Niche & Signature Pre-Training Techniques
Break down the non-obvious, lab-specific, or under-discussed engineering choices across architecture, precision, data curriculum, parallelism, and stability.

## Operational Reliability & Failure Lessons
Document publicly disclosed fault rates, goodput engineering, silent data corruption (SDC) defenses, checkpointing cadence, and cluster lessons.

## Disclosure Boundaries
Clearly separate primary verified disclosures (`T1`–`T3`) from secondary reporting (`T4`) and genuinely undisclosed details.
