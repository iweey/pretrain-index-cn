---
id: openai
name: OpenAI
region: United States
openness: hybrid
primary_accelerators:
  - NVIDIA V100 / A100 / H100 (legacy Azure supercomputers & gpt-oss)
  - NVIDIA GB200 NVL72 & GB300 NVL72 (Azure NDv6 & Stargate)
  - NVIDIA 10 GW systems partnership (2026+)
  - AMD Instinct MI450 series (6 GW partnership)
  - OpenAI + Broadcom custom ASIC (`Jalapeño`, 10 GW collaboration)
  - AWS Trainium3 & Trainium4 (2 GW commitment)
  - Cerebras Wafer Scale Engine 3 (WSE-3, low-latency serving)
interconnects:
  - NVLink 4 / NVLink 5 + NVSwitch
  - NVIDIA Quantum-2 NDR InfiniBand (400G)
  - NVIDIA Quantum-X800 InfiniBand (800G)
  - Broadcom Ethernet (custom accelerator fabrics)
flagship_models:
  - GPT-2 (2019)
  - GPT-3 175B (2020)
  - GPT-4 (2023)
  - DALL-E 3 (2023)
  - GPT-4o (2024)
  - o1 / o3 / o4-mini (2024–2025)
  - GPT-4.5 (2025)
  - gpt-oss-120b / gpt-oss-20b / gpt-oss-safeguard (2025)
  - GPT-5 / 5.1 / 5.2 (2025)
  - Sora 2 (2025; product discontinued)
  - GPT-5.3-Codex / 5.3-Codex-Spark / 5.4 / 5.5 / 5.6 (2026)
  - GPT-6 Astra / Sol / Luna (2026)
  - GPT-6.1 Sol / Terra, GPT-6.2 Astra / Sol, GPT-6.3 Astra (2026)
summary: Closed-frontier pioneer that exited Azure-only exclusivity across 7 silicon/cloud tracks (Stargate, Azure GB300 NVL72, NVIDIA 10 GW, AMD 6 GW MI450, Broadcom 10 GW + Jalapeño ASIC, AWS 2 GW Trainium3/4, Cerebras WSE-3), creator of Triton, μP lineage, TopK SAEs, weight-sparse transformers, and gpt-oss.
hardware_fleet:
  - cluster_or_fleet: Early Azure AI Supercomputer (GPT-3 / GPT-4 era)
    accelerators: NVIDIA V100 (GPT-3, 10,000 GPUs disclosed) → A100 (GPT-4 era; exact count undisclosed)
    scale: 10,000+ V100s (2020 Azure build); GPT-4 cluster size undisclosed
    interconnect: InfiniBand (exact generation varied by phase)
    frameworks:
      - Custom distributed training stack
      - Triton kernels
    models:
      - GPT-3 175B
      - GPT-4
    evidence_tier: T3_production_adopted
  - cluster_or_fleet: Azure ND H100 v5 Supercomputers
    accelerators: NVIDIA H100 80GB SXM5 (8 GPUs/VM)
    scale: Undisclosed total GPU count across Azure regions
    interconnect: NVLink 4 + NVSwitch intra-node; 3.2 Tbps/VM Quantum-2 NDR 400G InfiniBand scale-out
    frameworks:
      - Triton
      - Undisclosed internal PyTorch/CUDA distributed stack
    models:
      - GPT-4o
      - o1 / o3 series
      - GPT-4.5
    evidence_tier: T3_production_adopted
  - cluster_or_fleet: gpt-oss Open-Weight Training Fleet (cloud/fabric undisclosed)
    accelerators: NVIDIA H100 GPUs (exact SKU, cloud provider, and interconnect undisclosed in arXiv:2508.10925)
    scale: 2.1M H100-hours for gpt-oss-120b
    interconnect: Undisclosed
    frameworks:
      - PyTorch
      - Triton (expert-optimized kernels)
    models:
      - gpt-oss-120b / 20b
    evidence_tier: T3_production_adopted
  - cluster_or_fleet: Azure ND GB200 v6 & ND GB300 v6 Superclusters
    accelerators: NVIDIA GB200 NVL72 and GB300 NVL72 (Blackwell Ultra, 72 GPUs / 18 VMs per rack, 37 TB fast memory/rack, up to 130 TB/s intra-rack NVLink)
    scale: First at-scale production GB300 NVL72 cluster with >4,600 NVIDIA GB300 GPUs (Oct 2025)
    interconnect: NVLink 5 + NVSwitch intra-rack; full fat-tree non-blocking Quantum-X800 InfiniBand (800G class) scale-out
    frameworks:
      - Undisclosed
    models:
      - Frontier reasoning, agentic, and multimodal workloads
    evidence_tier: T3_production_adopted
  - cluster_or_fleet: Stargate Multi-Partner Buildout (Oracle / SoftBank / Samsung / SK)
    accelerators: NVIDIA systems (and broader multi-partner capacity)
    scale: Oracle 4.5 GW additional US capacity (Jul 2025); 5 new US sites toward $500B / 10 GW target (Sep 2025); Michigan 1 GW campus (Oct 2025); Samsung & SK memory/Korea DC partnership (Oct 2025)
    interconnect: Undisclosed per-site fabric
    frameworks:
      - Undisclosed
    models:
      - Next-generation frontier training & serving
    evidence_tier: T3_production_adopted
  - cluster_or_fleet: NVIDIA 10 GW Systems Partnership
    accelerators: NVIDIA systems (exact future SKUs per phase undisclosed)
    scale: 10 GW of AI datacenters (announced Sep 22, 2025; first phase launching 2026)
    interconnect: Undisclosed
    frameworks:
      - Undisclosed
    models:
      - Frontier training & serving
    evidence_tier: T3_production_adopted
  - cluster_or_fleet: AMD 6 GW Instinct GPU Partnership
    accelerators: AMD Instinct GPUs (starting with MI450 series)
    scale: 6 GW total deployment, beginning with 1 GW MI450 series in 2026 (announced Oct 6, 2025)
    interconnect: Undisclosed
    frameworks:
      - Undisclosed
    models:
      - Multi-generation AI compute
    evidence_tier: T3_production_adopted
  - cluster_or_fleet: Broadcom 10 GW Custom Accelerators & Jalapeño ASIC
    accelerators: OpenAI-designed LLM-inference ASIC (`Jalapeño`, unveiled Jun 24, 2026; 9-month tape-out) + multi-gen Broadcom roadmap
    scale: 10 GW multi-year custom accelerator deployment (announced Oct 13, 2025); Jalapeño slated for gigawatt-scale rollout (HBM/SRAM/process/TFLOPs undisclosed)
    interconnect: Broadcom Ethernet solutions
    frameworks:
      - Undisclosed
    models:
      - Multi-generation LLM inference serving
    evidence_tier: T3_production_adopted
  - cluster_or_fleet: AWS Trainium3 & Trainium4 Expansion
    accelerators: AWS Trainium3 and Trainium4 (Trainium4 expected delivery starting 2027)
    scale: $38B initial deal (Nov 3, 2025) expanded by +$100B over 8 years + $50B Amazon investment (Feb 27, 2026), committing to ~2 GW Trainium3/Trainium4 capacity
    interconnect: AWS NeuronLink / EFA (per-cluster topology undisclosed)
    frameworks:
      - Undisclosed
    models:
      - Stateful Runtime, Frontier, Bedrock Managed Agents & Cyber workloads
    evidence_tier: T3_production_adopted
  - cluster_or_fleet: Cerebras Wafer Scale Engine 3 (WSE-3) Serving Tier
    accelerators: Cerebras WSE-3
    scale: Undisclosed wafer count; production low-latency serving tier (launched Feb 12, 2026)
    interconnect: Undisclosed
    frameworks:
      - Integrated into OpenAI production serving stack
    models:
      - GPT-5.3-Codex-Spark (>1,000 tok/s, 128k text-only ctx)
    evidence_tier: T3_production_adopted
signature_techniques:
  - triton-tile-compiler-kernel-codesign
  - mup-and-completep
  - critical-batch-size-and-batch-warmup
  - sae-monosemanticity-and-circuit-tracing-diagnostics
  - vlm-dense-recaptioning-and-ocr-data-curation
  - attention-sinks-and-quiet-softmax
  - bpe-and-vocab-scaling
  - domain-stratified-perplexity-paloma
recipes:
  - gpt-2-stack
  - gpt-3-stack
sources:
  - title: An Empirical Model of Large-Batch Training
    url: https://arxiv.org/abs/1812.06162
    kind: paper
  - title: Language Models are Unsupervised Multitask Learners (GPT-2)
    url: https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf
    kind: paper
  - title: Scaling Laws for Neural Language Models
    url: https://arxiv.org/abs/2001.08361
    kind: paper
  - title: Language Models are Few-Shot Learners (GPT-3)
    url: https://arxiv.org/abs/2005.14165
    kind: paper
  - title: Tensor Programs V — Tuning Large Neural Networks via Zero-Shot Hyperparameter Transfer (μP)
    url: https://arxiv.org/abs/2203.03466
    kind: paper
  - title: GPT-4 Technical Report
    url: https://arxiv.org/abs/2303.08774
    kind: paper
  - title: Improving Image Generation with Better Captions (DALL-E 3)
    url: https://cdn.openai.com/papers/dall-e-3.pdf
    kind: paper
  - title: Scaling and Evaluating Sparse Autoencoders (16M Latents on GPT-4)
    url: https://arxiv.org/abs/2406.04093
    kind: paper
  - title: OpenAI Triton Repository
    url: https://github.com/openai/triton
    kind: repository
  - title: Learning to Reason with LLMs (o1)
    url: https://openai.com/index/learning-to-reason-with-llms
    kind: blog
  - title: Announcing The Stargate Project
    url: https://openai.com/index/announcing-the-stargate-project
    kind: blog
  - title: Stargate Advances with Partnership with Oracle (Jul 2025)
    url: https://openai.com/index/stargate-advances-with-partnership-with-oracle/
    kind: blog
  - title: Five New Stargate Sites (Sep 2025)
    url: https://openai.com/index/five-new-stargate-sites/
    kind: blog
  - title: Samsung and SK Join Stargate (Oct 2025)
    url: https://openai.com/index/samsung-and-sk-join-stargate/
    kind: blog
  - title: Expanding Stargate to Michigan (Oct 2025)
    url: https://openai.com/index/expanding-stargate-to-michigan/
    kind: blog
  - title: Microsoft Azure Delivers First At-Scale NVIDIA GB300 NVL72 Cluster for OpenAI (Oct 2025)
    url: https://azure.microsoft.com/en-us/blog/microsoft-azure-delivers-the-first-large-scale-cluster-with-nvidia-gb300-nvl72-for-openai-workloads/
    archive_url: https://web.archive.org/web/20261209123619/https://azure.microsoft.com/en-us/blog/microsoft-azure-delivers-the-first-large-scale-cluster-with-nvidia-gb300-nvl72-for-openai-workloads/
    kind: blog
  - title: NVIDIA Blog — Microsoft Azure World's First GB300 NVL72 Supercomputing Cluster for OpenAI
    url: https://blogs.nvidia.com/blog/microsoft-azure-worlds-first-gb300-nvl72-supercomputing-cluster-openai/
    kind: blog
  - title: OpenAI and NVIDIA Systems Partnership (10 GW, Sep 2025)
    url: https://openai.com/index/openai-nvidia-systems-partnership/
    kind: blog
  - title: OpenAI and AMD Strategic Partnership (6 GW, Oct 2025)
    url: https://openai.com/index/openai-amd-strategic-partnership/
    kind: blog
  - title: AMD and OpenAI 6 GW Press Release (Oct 2025)
    url: https://ir.amd.com/news-events/press-releases/detail/1260/amd-and-openai-announce-strategic-partnership-to-deploy-6-gigawatts-of-amd-gpus
    kind: blog
  - title: OpenAI and Broadcom Strategic Collaboration (10 GW, Oct 2025)
    url: https://openai.com/index/openai-and-broadcom-announce-strategic-collaboration/
    kind: blog
  - title: OpenAI and Broadcom Unveil Jalapeño LLM Inference Chip (Jun 2026)
    url: https://openai.com/index/openai-broadcom-jalapeno-inference-chip/
    kind: blog
  - title: AWS and OpenAI Partnership ($38B, Nov 2025)
    url: https://openai.com/index/aws-and-openai-partnership/
    kind: blog
  - title: OpenAI and Amazon Strategic Partnership (+$100B / 2 GW Trainium3 & Trainium4, Feb 2026)
    url: https://openai.com/index/amazon-partnership/
    kind: blog
  - title: OpenAI at AWS re:Invent 2026 (Dec 2026)
    url: https://openai.com/index/openai-aws-reinvent-2026/
    kind: blog
  - title: OpenAI Models on Google Cloud Model Garden (Oct 2026)
    url: https://openai.com/index/openai-models-google-cloud/
    kind: blog
  - title: Introducing gpt-oss
    url: https://openai.com/index/introducing-gpt-oss
    kind: blog
  - title: gpt-oss-120b & gpt-oss-20b Model Card / Technical Report
    url: https://arxiv.org/abs/2508.10925
    kind: paper
  - title: Introducing gpt-oss-safeguard (Oct 2025)
    url: https://openai.com/index/introducing-gpt-oss-safeguard/
    kind: blog
  - title: gpt-oss-safeguard Technical Report (Oct 2025)
    url: https://openai.com/index/gpt-oss-safeguard-technical-report/
    kind: report
  - title: Introducing GPT-5 (Aug 2025)
    url: https://openai.com/index/introducing-gpt-5/
    kind: blog
  - title: Sora 2 (Sep 2025; product discontinued)
    url: https://openai.com/index/sora-2/
    kind: blog
  - title: GPT-5.1 (Nov 2025)
    url: https://openai.com/index/gpt-5-1/
    kind: blog
  - title: Introducing GPT-5.2 (Dec 2025)
    url: https://openai.com/index/introducing-gpt-5-2/
    kind: blog
  - title: Introducing GPT-5.3-Codex (Feb 2026)
    url: https://openai.com/index/introducing-gpt-5-3-codex/
    kind: blog
  - title: Introducing GPT-5.3-Codex-Spark (Cerebras WSE-3, Feb 2026)
    url: https://openai.com/index/introducing-gpt-5-3-codex-spark/
    kind: blog
  - title: Introducing GPT-5.4 (Mar 2026)
    url: https://openai.com/index/introducing-gpt-5-4/
    kind: blog
  - title: Introducing GPT-5.5 (Apr 2026)
    url: https://openai.com/index/introducing-gpt-5-5/
    kind: blog
  - title: GPT-5.6 — Sol / Terra / Luna (Jul 2026)
    url: https://openai.com/index/gpt-5-6/
    kind: blog
  - title: GPT-6 Astra (2026)
    url: https://openai.com/index/gpt-6-astra/
    kind: blog
  - title: Introducing GPT-6 Sol and Luna (2026)
    url: https://openai.com/index/introducing-gpt-6-sol-and-luna/
    kind: blog
  - title: Introducing GPT-6.1 Sol (Sep 2026)
    url: https://openai.com/index/introducing-gpt-6-1-sol/
    kind: blog
  - title: Introducing GPT-6.1 Terra (Oct 2026)
    url: https://openai.com/index/introducing-gpt-6-1-terra/
    kind: blog
  - title: Introducing GPT-6.2 Astra & Sol (Nov 2026)
    url: https://openai.com/index/introducing-gpt-6-2-astra-sol/
    kind: blog
  - title: Introducing GPT-6.3 Astra (Dec 2026)
    url: https://openai.com/index/introducing-gpt-6-3-astra/
    kind: blog
  - title: Weight-Sparse Transformers Have Interpretable Circuits
    url: https://arxiv.org/abs/2511.13653
    kind: paper
  - title: Understanding Neural Networks Through Sparse Circuits (Nov 2025)
    url: https://openai.com/index/understanding-neural-networks-through-sparse-circuits/
    kind: blog
  - title: Perplexity and Intelligence (Nov 2026)
    url: https://openai.com/index/perplexity-and-intelligence/
    kind: report
---

## Hardware Fleet & Interconnect Topology

OpenAI historically co-designed InfiniBand GPU supercomputers inside **Microsoft Azure** — transitioning through V100, A100, **H100 (`ND H100 v5`)**, **GB200 NVL72**, and **GB300 NVL72 (`ND GB300 v6`)**. In 2025–2026, OpenAI fully exited single-cloud exclusivity across **seven distinct silicon/cloud tracks**, plus model distribution on Google Cloud Model Garden:

| Fleet / Partnership | Accelerators / Silicon | Key Verified Scale & Dates | Fabric / Specs | Evidence |
| :--- | :--- | :--- | :--- | :--- |
| **Azure `ND H100 v5` (2023–2025)** | NVIDIA H100 80GB SXM5 (8/VM) | Undisclosed total GPU count | NVLink 4 + NVSwitch; 3.2 Tbps/VM Quantum-2 NDR 400G IB | T3 |
| **Azure `ND GB300 v6` (Oct 2025)** | **NVIDIA GB300 NVL72** (72 GPUs / 18 VMs/rack) | First at-scale production cluster: **>4,600 GB300 GPUs** | Up to **130 TB/s** intra-rack NVLink, **37 TB** fast memory/rack; full fat-tree **Quantum-X800 IB** | T3 |
| **Stargate Expansions (Jul–Oct 2025)** | Multi-partner AI datacenters | Oracle **4.5 GW** extra US capacity; **5 new US sites** toward **\$500B / 10 GW**; **Samsung & SK** memory/Korea DCs; **Michigan 1 GW** campus | Undisclosed per-site fabric | T3 |
| **NVIDIA 10 GW Systems (Sep 22, 2025)** | NVIDIA systems | **10 GW** of AI datacenters (first phase launching 2026) | Undisclosed | T3 |
| **AMD 6 GW Instinct (Oct 6, 2025)** | **AMD Instinct** (starting with **MI450**) | **6 GW** total (initial **1 GW** MI450 in 2026) | Undisclosed | T3 |
| **Broadcom 10 GW + `Jalapeño` (Oct 2025 / Jun 24, 2026)** | Custom OpenAI **LLM-inference ASIC (`Jalapeño`)** | **10 GW** multi-year roadmap; **`Jalapeño`** taped out in **9 months** (accelerated by OpenAI models) for gigawatt-scale deployment | Broadcom Ethernet; HBM/SRAM/process/TFLOPs **undisclosed** | T3 |
| **AWS Trainium3 & Trainium4 (Nov 2025 / Feb 27, 2026)** | **AWS Trainium3 & Trainium4** | **\$38B** initial deal + **\$100B / 8 yr** expansion + **\$50B** Amazon investment; **~2 GW** Trainium3/4 (Trainium4 delivery starting 2027) | Undisclosed cluster fabric; expanded at re:Invent 2026 | T3 |
| **Cerebras WSE-3 (Feb 12, 2026)** | **Cerebras Wafer Scale Engine 3** | Undisclosed wafer count; production low-latency tier powering `GPT-5.3-Codex-Spark` (**>1,000 tok/s**, 128k text-only ctx) | Integrated into OpenAI's serving stack | T3 |
| **Google Cloud Model Garden (Oct 21, 2026)** | Distribution only (NOT verified TPU training) | Frontier OpenAI models + Codex workflows distributed via Google Cloud Model Garden | N/A (model distribution) | T3 |

### Compiler & Software Contributions
- **Triton (`github.com/openai/triton`):** OpenAI authored the Python-like tile-based GPU language and MLIR-backed compiler widely adopted across the industry for fused FlashAttention, MoE, FP8/FP4 quantization, and custom normalization kernels.
- **Internal Stack Opacity:** OpenAI does not disclose its internal distributed training framework, checkpointing storage fabric, failure-recovery software, or exact parallelism layout (`TP/PP/CP/EP/DP`) for flagship proprietary models.

## 2025–2026 Model Lineup

- **Open-weight & safeguard releases:** `gpt-oss-120b` / `gpt-oss-20b` (Aug 2025, `arXiv:2508.10925`) and **`gpt-oss-safeguard-120b` / `20b`** (`2025-10-29`).
- **GPT-5 family:** `GPT-5` (`2025-08-07`), `Sora 2` (`2025-09-30`, later discontinued), `GPT-5.1` (`2025-11-12`), `GPT-5.2` (`2025-12-11`), `GPT-5.3-Codex` (`2026-02-05`), **`GPT-5.3-Codex-Spark`** (`2026-02-12`, Cerebras WSE-3 low-latency tier), `GPT-5.4` (`2026-03-05`), `GPT-5.5` (`2026-04-23`), `GPT-5.6` Sol/Terra/Luna (`2026-07-09`).
- **GPT-6 family (2026):** `GPT-6 Astra` (Sep 2026), `GPT-6 Sol & Luna` (Sep 2026), `GPT-6.1 Sol` (`2026-09-29`), `GPT-6.1 Terra` (`2026-10-26`), `GPT-6.2 Astra & Sol` (`2026-11-17`), and **`GPT-6.3 Astra`** (Dec 2026). *(Note: `GPT-6 Cyber` / `GPT-6.2 Cyber` are referenced in OpenAI's AWS re:Invent 2026 announcement.)*

## Niche & Signature Pre-Training Techniques

- **Predictable Scaling at ≤1/1,000× Compute (`GPT-4`, `arXiv:2303.08774`):** Built an internal stack forecasting GPT-4's final cross-entropy loss and benchmark scores from runs consuming **≤ 1/1,000th** of flagship compute — extending power-law scaling (`arXiv:2001.08361`), critical batch-size noise scales (`arXiv:1812.06162`), and **µP zero-shot hyperparameter transfer** (`arXiv:2203.03466`, **led by Microsoft Research**, co-authored with OpenAI).
- **Dense Synthetic Recaptioning (`DALL-E 3`):** Re-captioned noisy web alt-text using a bespoke captioner to unlock major text-image adherence gains without altering the base diffusion architecture.
- **K-Sparse (TopK) Autoencoders at 16M Latents (`arXiv:2406.04093`):** Replaced fragile $L_1$ penalties with direct **TopK activation** + auxiliary dead-latent revival loss, scaling cleanly to **16M latents trained on 40B tokens of GPT-4 activations**.
- **Inference-Time Reasoning Scaling (`o1` / `o3` paradigm):** Shifted frontier scaling beyond raw next-token pre-training FLOPs toward reinforcement learning over internal chain-of-thought reasoning traces.
- **`gpt-oss-120b` & `gpt-oss-20b` Open-Weight Architecture (`arXiv:2508.10925`, Aug 2025):**
  - `gpt-oss-120b`: ~117B total / **5.1B active** (Top-4 of 128 experts, 36 layers), `131,072` context via **YaRN RoPE** (`factor=32`), tokenizer **`o200k_harmony`**, **2.1M H100-hours**.
  - `gpt-oss-20b`: ~21B total / **3.6B active** (Top-4 of 32 experts, 24 layers), `131,072` context.
  - **Attention & Precision:** Alternating **128-token sliding-window** and full causal GQA, learned per-head **softmax attention sinks**, and native **OCP MXFP4** MoE quantization (`120b` fits on a single 80 GB GPU; `20b` fits in 16 GB).
- **Weight-Sparse Transformers (`arXiv:2511.13653`, Nov 17, 2025):** Enforces extreme weight sparsity during decoder-only Transformer pre-training so each neuron maintains only a few nonzero connections, then prunes to recover fine-grained, human-understandable minimal task circuits — surfacing clear capability-interpretability trade-offs vs. dense models.
- **Perplexity-as-Capability-Indicator (*Perplexity and Intelligence*, `2026-11-22`):** OpenAI Chief Scientist Jakub Pachocki reported held-out codebase log-perplexity progression across generations — **GPT-3.5 `~0.99`**, **GPT-4 `~0.91`**, and a recent frontier model at **`~0.76`** producing groundbreaking results on open math problems — warning of further transformative capability shifts in the **`~0.68–0.7` log-perplexity window** and proposing shared industry limits. (See Anthropic's Dec 4, 2026 response *Measuring model capabilities for pacing the frontier* for empirical RL decoupling critiques.)

## Operational Reliability & Cluster Lessons

- **Zero Public Fault / Goodput Telemetry:** OpenAI has not published MTBF, unexpected interruption counts, hardware failure breakdowns, SDC rates, MFU, or goodput figures for GPT-3 through GPT-6.3 Astra or `gpt-oss`.
- **Silent-Bug Forecasting Payoff:** The `GPT-4 Technical Report` notes that achieving predictable scaling across three orders of magnitude required deep debugging to catch subtle numerical and optimization bugs *before* launching the flagship run — turning small-scale forecasting pipelines into pre-training regression tests.
- **Hardware Diversification:** Moving from Azure-only clusters to seven distinct silicon/cloud partners (NVIDIA, AMD, Broadcom/`Jalapeño`, AWS Trainium3/4, Cerebras WSE-3, Oracle/SoftBank/Stargate) mitigates single-vendor supply constraints while preserving low-latency specialized serving tiers.

## Disclosure Boundaries

- **Primary verified (`T1`–`T3`):** GPT-2 & GPT-3 recipes, scaling laws (`arXiv:2001.08361`), critical batch size (`arXiv:1812.06162`), µP (`arXiv:2203.03466`), GPT-4 predictable-scaling disclosure (≤ 1/1,000th compute), DALL-E 3 synthetic recaptioning, TopK SAE scaling (`arXiv:2406.04093`), Triton (`openai/triton`), `gpt-oss-120b`/`20b` (`arXiv:2508.10925`) & `gpt-oss-safeguard`, Weight-Sparse Transformers (`arXiv:2511.13653`), *Perplexity and Intelligence* (Nov 2026), Azure `ND H100 v5` / `ND GB300 v6` (>4,600 GB300 GPUs), Stargate expansions, NVIDIA 10 GW, AMD 6 GW MI450, Broadcom 10 GW + `Jalapeño` ASIC, AWS \$38B + \$100B / 2 GW Trainium3 & Trainium4, Cerebras WSE-3 (`GPT-5.3-Codex-Spark`), Google Cloud Model Garden distribution, and GPT-5.x / GPT-6.x launch posts listed in `sources`.
- **Secondary / unconfirmed reporting (`T4`):** Rumors of OpenAI training on Google TPUs (only **Model Garden distribution** is officially verified), exact launch day-of-month for `GPT-6 Astra`, `GPT-6 Sol & Luna`, and `GPT-6.3 Astra`, and external chip/cost estimates beyond official announcements.
- **Genuinely undisclosed:** Architecture, parameter/expert counts, token budgets, data recipes, precision formats (FP8/FP4), parallelism layouts, optimizer hyperparameters, and fault/goodput telemetry for **GPT-4, GPT-4o, o1/o3/o4, GPT-4.5, GPT-5.x, and GPT-6.x**, plus silicon specifications (**HBM/SRAM/process node/TFLOPs**) of **`Jalapeño`**.
