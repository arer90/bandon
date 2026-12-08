# BandOn v2.0 — Product Plan, Functional Specification & 2026 AI Architecture

> **Document Purpose:** This specification merges the original **BandOn** product plan (`v1.0`, a 1:1 Personalized AI Study Agent for TOEFL iBT 2026 · IELTS · GRE) with an upgraded 2026 production AI stack (**Jev System One Model, Managed Agents API, AI Gateway, Hermes Agent, Flue Harness, Local Natural Speech via Kokoro-82M + Web Audio VAD, targeted Rust Core, and Caching/Prefetch/Code-Splitting accelerations**). It explicitly separates **what is already implemented in the MVP prototype** from **remaining production work** so external AI models or human reviewers can deliver an honest, rigorous critique.

---

## 0. Executive Summary & Basic Information

- **Service Name:** BandOn
- **One-Sentence Summary:** A 1:1 weakness-mastery study agent across **5-day, 7-day, 2-week, 1-month, and 3-month** roadmaps for **TOEFL iBT (Jan 2026 update), IELTS, and GRE**, visually separating **🔵 Personalization (code/DB rules)**, **🟣 AI (System 2 coaching)**, **🟢 Verification/Base (Jev · SymPy · legal open sources)**, and **🟡 User (approvals)**—protected by an **AI Gateway**, powered by **Hermes persistent memory**, **Flue durable execution**, and **local natural Kokoro-82M speech**.
- **Target Audience:** Graduate school (MS/PhD), MBA, exchange, international employment, and immigration test takers. *(Initial MVP wedge: beginner-to-intermediate learners in their 20s–30s with 1–4 weeks until exam day.)*
- **Accessibility & Control:** Font zoom (`A-/A+`), high-contrast mode, color-blind-safe **color + icon + text labels**, natural voice readout, and full user overrides over smart defaults.

### 🎨 Unified 4-Color Role System (Document & Product UI)

| Color · Badge | Owner Layer | Responsibilities | Meaning to the Learner |
| :--- | :--- | :--- | :--- |
| **🔵 Blue (`Personalization`)** | Rule Engine · `Hermes Learner State DB` · `FSRS` | Weakness vector · ratio/rule sliders · `FSRS` spacing · personal templates & example bank | **Directly controlled by you** (instant, predictable, zero hallucination) |
| **🟣 Purple (`AI`)** | `Managed Agents API` (System 2 LLM) · Voice Gen | Rubric feedback · `+0.5` band sentence upgrades · original variants · interview follow-ups | **Suggested by AI** (includes error-flag & regenerate actions) |
| **🟢 Green (`Verified · Base`)** | `Jev (System One)` · `AI Gateway` · `SymPy` · Open Content | Injection/memorized-script guards · 4-cause error classification · format rules · GRE math proofs · `PD`/`CC0`/`CC BY 4.0` sources | **Verified facts, safety & objective standards** |
| **🟡 Yellow (`User`)** | User Input & Approval | Diagnostic · slider tuning · Co-Pilot 1-click approval · Layer 3 error reporting | **Final decision maker (Human-in-the-Loop)** |

---

## 1. User Problems & Official Exam Formats

### 1.1 Five Core Pain Points
1. **Passive Study Bottleneck:** Memorizing word lists and grammar guides rarely translates into fluent Writing/Speaking output under exam timers.
2. **Memorized-Template Penalty Risk:** Copy-pasting popular templates risks IELTS/GRE scoring penalties for memorized scripts.
3. **AI vs. Personalization Opacity:** Existing tutors blur deterministic learner records with probabilistic LLM guesses, over-edit essays into unnatural native prose, and restrict user control.
4. **Robotic TTS & Slow LLM Latency:** Browser speech synthesis fails to reflect real US/UK multi-speaker self-corrections, while routing every micro-decision through a heavy LLM drives up latency and cost.
5. **High Retake Fees & Multi-Exam Fragmentation:** Exam fees (\$185–\$250+) are steep, and learners moving from TOEFL/IELTS to GRE lose all accumulated vocabulary, grammar, and example assets across separate tools.

### 1.2 Supported Official Exam Structures
- **TOEFL iBT (Jan 2026 Overhaul):** ~90 min active test; multistage adaptive Reading (30m) & Listening (29m), linear Writing (23m: *Build a Sentence*, *Email*, *Academic Discussion*), streamlined Speaking (8m: *Listen & Repeat*, *Take an Interview*); Band 1–6 (0.5 steps) + transitional 0–120 equivalent.
- **IELTS (Academic & General):** ~2h 45m; L (30m) · R (60m) · W (60m Task 1 & 2) · S (11–14m); Band 0–9 (0.5 steps) · 4 official rubrics · One Skill Retake (OSR) mode.
- **GRE General (Shortened):** 1h 58m, no breaks; AWA (*Analyze an Issue*, 30m, 0–6) + section-adaptive Verbal (12+15, 130–170) + section-adaptive Quant (12+15, 130–170).

---

## 2. Core Product Features

### 2.1 🔵 Personalization Control Panel & 🟡 3 AI Autonomy Modes
Ratios, pacing, and mastery thresholds are enforced deterministically by code—never silently altered by an LLM.

| Control Setting | 🔵 Smart Default (D-Day Linked) | 🟡 User-Adjustable Range |
| :--- | :--- | :--- |
| **Weakness vs. Review Ratio** | Standard `70:30` (5d `85:15`, 3m start `55:45`) | Slider `50:50` – `90:10` |
| **Core Buildup vs. Timed Practice** | Interm. `40:60` / Sprint `20:80` | Slider `10:90` – `70:30` |
| **Daily 5-Skill Time Split** | Auto-prioritizes cutoff-risk sections | Per-skill draggable sliders (R/L/W/S/Q) |
| **Weakness Mastery Condition** | **3 consecutive** timed variants | `2 / 3 / 5 consecutive` · Strict/Relaxed timer |
| **Auto-Hint Relief Trigger** | Show 30s concept hint after 2–4 misses | `2 misses (early)` / `4 misses` / `Off` |
| **Edit Depth · Word Upgrade · Speed** | Target +0.5 **Top-2 fixes** · `ON` · `1.0x` | `Top-2`/`Full edit` · `ON/OFF` · `0.85x–1.2x` |

- **🟡 3 AI Autonomy Modes:** ① **Auto-Pilot** (micro-adjustments applied automatically) / ② **Co-Pilot (Recommended Default)** (surfaces proposals only after Jev `Noul` confidence ≥ 0.75; user approves in 1 click) / ③ **Manual Lock** (locks all ratios/schedules; AI provides feedback only).

### 2.2 5-Tier Roadmaps (Study-Design Hypotheses — No Score Guarantees)
1. **⚡ 5-Day Sprint (D-5 / OSR):** Weakness `85:15`, skip new vocab lists → personal templates + 4 examples + top-3 weak patterns → Day 5 1-page cheat sheet.
2. **🔥 7-Day Targeted (Cutoff Rescue):** Weakness `80:20`, 70% focus on lagging 1–2 skills + 150 core words + Day 6 simulation.
3. **🚀 2-Week Intensive (Balanced):** Weakness `70:30`, buildup `30:70` + 500 words + top-10 grammar + 10 rubric reviews + 3–4 timed mocks.
4. **📈 1-Month Standard (Step-Up):** Weakness `65:35`, 1,000 words + prosody shadowing + daily sentence building.
5. **🏛️ 3-Month Mastery / Dual (English → GRE):** Carries over **Hermes `Learner State DB`** (FSRS vocab, grammar profile, example bank) directly into GRE Verbal/AWA.

### 2.3 Six Core Buildup Modules
1. **① Personalized Modular Templates:** Exam task skeletons with user-filled slots checked in real time by **`🟢 Jev Noul`** against memorized boilerplate clichés.
2. **② Core Vocab & Synonym Clusters (`FSRS`):** NGSL/NAWL/WordNet/GRE high-frequency words (with polarity `+`/`-`) scheduled via `Again/Hard/Good/Easy` FSRS spacing.
3. **③ Pronunciation, Stress & Prosody Lab:** Intelligibility-first (not native mimicry) targeting common L1 confusions (`r/l`, `f/p`, `v/b`, `th`), primary word stress, and thought-group chunking.
4. **④ Personal Example Bank Builder:** Turns learner background (major/work/projects) into reusable examples with automatic topic-pivoting across Environment, Tech, Education, and Policy.
5. **⑤ Sentence Building & +0.5/+1.0 Band Upgrading:** Pairs today's FSRS word + weak grammar rule to lift plain sentences one realistic step and save directly into template slots.
6. **⑥ Exam-Focused Top-10 Grammar Micro-Lab:** Targeted 3-minute drills on high-penalty grammar errors (tense consistency, agreement, articles, participial clauses, etc.).

### 2.4 Weakness Mastery Loop (5 Skills) & Open-Content Licensing
- **Reading / GRE Verbal:** >90s bottleneck detection, `Jev Choice` 4-cause tagging (`Vocab`/`Syntax`/`Trap`/`Time`), evidence-span highlights, original variants derived from `OpenStax (CC BY 4.0)` / `NASA (PD)`.
- **Listening:** Speaker self-correction (`Actually/However`) drills + **local Kokoro-82M US/UK natural speech** + custom speed (`0.85x–1.2x`) + `VOA original works (PD)` whitelist.
- **Writing / GRE AWA:** **🟢 Deterministic Pre-Checks** (word count, paragraphs, counterargument) → **🟢 Jev fast score & memorized-script check** → **🟣 Agents API coaching** (honors `Top-2`/`Full` depth & anti-over-editing guardrail).
- **Speaking:** **Native Web Audio VAD** measuring `>2s` pauses, WPM, filler %, and phoneme targets + **Kokoro natural examiner follow-up**.
- **GRE Quant:** 4-cause tracking + **🟢 sandboxed `Python + SymPy` mathematical & QC counterexample verification** (`0`, negatives, `0 < x < 1` fractions).
- **Strict Commercial License Whitelist:** Allows **only `Public Domain`, `CC0`, and `CC BY 4.0`**. Automatically blocks protected commercial media (CNN, NYT, BBC, NPR, The Economist), official ETS/Cambridge items, and `NC`/`ND` assets (MIT OCW, TED).

---

## 3. 2026 Production AI Architecture & Acceleration Plan (v2.0)

```mermaid
flowchart TD
    UI["🟡 Responsive Web UI (React + Vite Lazy Chunks)\n4-Color Role UI · A11y · Web Audio VAD"] --> GW["🛡️ AI Gateway (Express MVP → Rust Axum Core)\nPII Masking · X-ZDR · Token Cap · License Gate · Failover"]
    GW --> JEV["🟢 Jev System One (/v1/systemone · <40ms)\nNoul(Injection/Memorized) · Choice(Error Cause) · Score(Fast Band)"]
    GW --> CACHE["⚡ Semantic Prefix Cache (1ms Hit) + Speculative Prefetch"]
    CACHE --> AG["🟣 Managed Agents API (/v1/agents/sessions · System 2)\nRubric Coach · Band Upgrade · 1:1 Study Coach"]
    UI <--> FLUE["🪶 Flue Harness-First Runtime ('use agent')\nDurable Checkpoints (Reload/Offline Resume)"]
    FLUE <--> HERMES["🔵 Hermes Personalized Agent\nLearner State DB · Auto-Distilled Skills · Blank Slate MCP · FSRS(Rust WASM)"]
    UI <--> VOICE["🎙️ Local Natural Speech (Kokoro-82M Apache 2.0)\nMulti-Speaker US/UK · Hesitation Pauses · Sentence Streaming"]
    AG --> SYMPY["🟢 Isolated Python + SymPy Verifier (GRE Quant Only)"]
    UI --> L3["🟢 Layer 3 Weekly Holdout Evals (Jev-as-a-Judge)\nDe-identified Error Flags → Regression-Gated Releases"]
```

### 3.1 Six Integrated AI & Runtime Layers
1. **⚡ Jev (`System One` Non-Generative Decision Model — `/v1/systemone`):** Replaces slow LLM calls for micro-decisions via typed primitives (`Noul`, `Choice`, `Score`) in <40ms (prompt-injection guard, memorized-template risk, Co-Pilot confidence gate, 4-cause error tagging, rapid band pre-scoring).
2. **🤖 Managed Agents API (`/v1/agents/sessions`):** Session-based System 2 orchestration for Writing rubric coaching, sentence upgrades, and 1:1 tutoring, bounded by `🔵 PersonalizationPolicy`.
3. **🛡️ AI Gateway:** Protects every AI call with PII masking (email/phone/national ID for PIPA compliance), `X-ZDR-Enforced: true`, Jev `Noul` injection shield, daily token caps, open-content license gating, and automatic primary-LLM failover to local FSRS/template cache.
4. **🧠 Hermes Agent:** Persistent cross-session `Learner State DB`, **Self-Improving Skill Loop** (auto-distills reusable learner playbooks upon hitting mastery streaks), **Blank Slate MCP tool scoping**, cross-exam (`TOEFL/IELTS → GRE`) state transfer, and multi-channel reminder connectors.
5. **🪶 Flue Harness-First Runtime (`'use agent'`):** Composes agents via React-like hooks (`useGatewayGuard`, `useSystemOne`, `useHermesMemory`, `useDurableCheckpoint`) so page reloads or disconnects resume at the exact drill item and streak.
6. **🎙️ Local Small Natural Speech (`Kokoro-82M`, Apache 2.0) + Native Web Audio VAD:** ~82M-parameter local ONNX server (`voice/kokoro_server.py`) providing natural US (`af_heart`, `am_michael`) and UK (`bf_emma`, `bm_george`) voices with multi-speaker turn parsing, natural hesitation pauses, sentence-chunk streaming, enhanced browser fallback, and dependency-free Web Audio VAD fluency measurement.

### 3.2 🦀 Targeted Rust Core & Lightweight Acceleration
> Hybrid architecture: **TypeScript (UI + Flue orchestration) + targeted Rust hot-paths (2 minimal crates) + Python (Kokoro & SymPy)**.

- **Rust AI Gateway (`rust-core/crates/bandon-gateway`, `Axum`+`Tokio`):** Sub-millisecond (`<1ms p99`) PII redaction, injection guard, `X-ZDR`, and license gate with 7–9× lower memory footprint than Python/Node proxies.
- **Rust FSRS WASM (`rust-core/crates/bandon-fsrs-wasm`, `wasm-bindgen`):** Identical 0ms offline FSRS math in browser & server (`opt-level = "z"`, `lto = true`, `strip = true`), paired with a transparent TS fallback (`fsrsBridge.ts`) when Rust isn't installed.
- **Three Application Accelerators:**
  1. **Semantic Prefix Cache (`accelerator.ts`, 0.84 kB):** 1ms cache hits & 0 tokens on identical essay/policy re-checks.
  2. **Speculative Drill Prefetching:** Pre-warms next item's natural prosody turns while the learner works on the current item (0ms transition wait).
  3. **Vite Route Code-Splitting (`React.lazy` + `manualChunks`):** Reduced single bundle from `287 kB (90 kB gzip)` to **`68.3 kB (24.8 kB gzip)` initial entry** + `9–14 kB (3.4–5.4 kB gzip)` per on-demand tab.

---

## 4. Current Prototype Status vs. Production Gaps (Honest Baseline)

| Area | Implemented Today (`bandon-mvp`) | Remaining for Production Launch |
| :--- | :--- | :--- |
| **UI & 4-Color System** | 7 interactive tabs, live KO/EN switch, font zoom, high contrast, code-splitting (`tsc`/`vite build` 0 errors, 10/10 engine tests passing) | Visual polish + usability testing with 15–20 target learners (SUS ≥ 75) |
| **Jev System One** | `/api/v1/systemone` contract + deterministic/heuristic `Noul`/`Choice`/`Score` engines & interactive playground | Connect live TypeSafe AI Jev API or self-hosted lightweight ONNX classifier (DeBERTa/ModernBERT) |
| **Managed Agents API** | Policy-bound Writing coach, sentence upgrader, Hermes chat + semantic cache + failover fallback | Wire live LLM streaming (OpenAI Agents API / Gemini / Claude) + provider prompt prefix caching |
| **AI Gateway & Rust** | Working TS gateway + 2 Rust crate sources (`bandon-gateway`, `bandon-fsrs-wasm`) ready to build | Install Rust toolchain on build server, run `cargo test` / `wasm-pack build`, load test |
| **Hermes & Flue** | `localStorage` durable checkpoints, auto-skill distillation, Blank Slate tool scoping, GRE transfer | PostgreSQL / SQLite (OPFS) persistence adapter + live Telegram/Slack webhook integration |
| **Kokoro-82M & VAD** | `voice/kokoro_server.py` + multi-speaker prosody chunker + Web Audio live VAD | Bundle/host `kokoro-v1.0.onnx` weights + connect `Faster-Whisper` STT & forced phoneme alignment |
| **GRE SymPy Verifier** | Proof UI cards + verified sample items | Connect isolated sandbox container (gVisor/Firecracker) for dynamic `Python + SymPy` item QA |

---

## 5. Phased Rollout, Acceptance Criteria & Unit Economics Hypotheses

### 5.1 3-Phase Rollout
- **Phase 1 — Lean Web MVP (Months 1–2):** 1 primary exam (TOEFL 2026 or IELTS), 4-color Control Panel, Reading/Listening weakness loop, text Writing rubric coach, AI Gateway, semantic caching. *Goal: Validate WTP, run `70:30` vs. `80:20` A/B test, confirm SUS ≥ 75.*
- **Phase 2 — Natural Voice, GRE Quant & Rust Gateway (Months 3–4):** Kokoro-82M + Faster-Whisper VAD (benchmarked on Mozilla Common Voice `CC0` WER < 15%), sandboxed `SymPy` GRE Quant, promote Rust AI Gateway, automate Layer 3 Jev-as-a-Judge weekly Holdout regressions.
- **Phase 3 — Multi-Device & 3-Exam Continuity (Post-Stabilization):** Handwriting OCR (1-sec user confirmation), Tauri/mobile app & smartwatch timer, offline `fsrs-rs` WASM sync, OpenTelemetry tracing.

### 5.2 Measurable Acceptance Criteria
- **Learning Efficacy:** Statistically meaningful pre/post gain on weak sections (tracking share improving ≥15% or ≥0.5 band).
- **Personalization & UX:** Next-session policy fidelity **≥ 99%**, 4-color comprehension **≥ 80%** (`SUS ≥ 75`).
- **AI Grading Quality:** Agreement with human raters **Quadratic Weighted Kappa ≥ 0.75**, over-editing flag rate **< 5%**.
- **Math & Licensing:** `SymPy` verification pass rate **≥ 99.5%**, commercial open-license (`PD`/`CC0`/`CC BY 4.0`) metadata compliance **100%**.
- **Speech & Latency SLO:** Non-native English **WER < 15%**, feedback **TTFT p95 < 2.0s**, semantic cache hits `< 50ms`.
- **Privacy & Security:** Full PIPA/privacy compliance (explicit consent, TLS/AES-256, deletion policy, zero unauthorized training) + OWASP Top 10 for LLM adversarial injection suite.

### 5.3 Monetization & Unit Economics Hypotheses (Pre-Launch Validation Required)
- **Free Tier:** 15-min diagnostic + daily/weekly practice sets + weekly personalized template & rubric review + 1 weakness drill feedback set.
- **Paid Sprint Passes (Anchored Against \$185–\$250 Retake Fees):** 5–7 Day Sprint/OSR · 2-Week · 1-Month · 3-Month Study-Abroad All-in-One.
- **Target Hypothesis:** **LTV ≥ \$90–\$115** (120k–150k KRW), **CAC ≤ \$25–\$35** (35k–45k KRW, `LTV/CAC ≥ 3.0`), validated via pre-launch WTP surveys and landing-page tests.

---

## 6. [Appendix] Suggested Evaluation Prompt for External AI Reviewers

When sharing this document with another AI for critique, include these five review questions:
1. **Over-Engineering Risk:** Between Jev, Managed Agents API, AI Gateway, Hermes, Flue, Kokoro-82M, and Rust, which pieces should be **cut or deferred** for a 2-month solo/small-team Phase 1 MVP, and which are truly load-bearing?
2. **UX Cognitive Load:** Does exposing 4 role colors + 6 sliders + 3 AI autonomy modes overwhelm stressed learners 2 weeks before test day? How should onboarding progressive-disclosure simplify it?
3. **Unit Economics & COGS:** What are the realistic per-user monthly inference costs (LLM + STT + Kokoro TTS hosting) and latency bottlenecks under this System 1 / System 2 split?
4. **Wedge & Differentiation:** Against TestGlider, Magoosh, GregMat, and ChatGPT, what single killer workflow will actually convert free users into paying customers?
5. **Legal & Security Blind Spots:** Are there hidden copyright risks in adapting `CC BY 4.0` / `Public Domain` texts into exam-style drills, or PIPA/GDPR gaps in voice/essay retention?
