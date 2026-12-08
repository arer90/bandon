# BandOn v3.0 — Audit-Hardened, Lean Production Plan & Architecture Specification

> **Revision Summary (v2.0 → v3.0):** Incorporates every critical finding from two independent external AI audits—fixing **copyright/license blockers (OpenStax NC-SA & AI-ingestion ban, NGSL/NAWL CC BY-SA, non-ZDR Agents APIs), the Jev `Noul` API schema bug, 3-runtime & premature Rust over-engineering, Kokoro CPU/HA-GPU cost traps, color-blind/UX overload, and statistically underpowered acceptance criteria**. Scoped for a **1–2 person team to validate real willingness-to-pay and learning efficacy in 8 weeks**.

---

## 0. Core Positioning & Accessible 2-Label System

- **Service Name:** BandOn
- **Phase 1 Single Killer Wedge (Hypothesis):** **IELTS Writing One Skill Retake (OSR) 14-Day Sprint** *(South Korea IELTS is 100% computer-delivered since Mar 2026; ₩218,610 OSR fee, 60-day window; text-only Writing fits Phase 1 cleanly without GPU audio costs).*
- **Phase 2 Expansion Wedge:** **TOEFL iBT (Jan 21, 2026 Overhaul) new tasks** (`Complete the Words`, synthetic `Read in Daily Life`, deterministic `Build a Sentence`, 0s-prep `Listen & Repeat` / 4 pre-recorded `Take an Interview` prompts) + **GRE Shortened** cross-exam upsell.
- **WCAG AA+ 2-Label System (Replaces 4-Color Scheme):** Blue/Purple fail deuteranopia separation (ΔE00 = 0.9) and Yellow fails text contrast (1.9:1). Every UI screen now uses **2 high-contrast labels + explicit action buttons**:
  - **`✔ Rule · Key-Checked`** (`#0F172A` / `#065F46`): Deterministic code, word-count/timer checks, answer keys, `ts-fsrs` spacing (**no LLM involved**).
  - **`✦ AI-Generated (Review)`** (`#4C1D95`): Probabilistic LLM output — simultaneously serves as **Korea AI Basic Act (effective Jan 22, 2026) Art. 31 prior generative AI disclosure**.
  - **User Approval:** Explicit high-contrast action buttons rather than a separate low-contrast color layer.

---

## 1. Lean Phase 1 Architecture (8 Weeks, 1–2 Developers)

Removes triple-agent overlap (`Flue` + `Hermes` Python daemon + `Managed Agents API`) and premature Rust/GPU hosting in favor of **stateless direct LLM calls + deterministic rules + Postgres + payments**.

```mermaid
flowchart LR
  UI["React + Vite SPA\n2-Label UI · 3-Step Mission · OSR Gate"] --> GW["Node/TS AI Gateway\nAuth · Rate Limit · First-Pass PII Mask\nDaily Token Hard Cap · Server TTFT Timer"]
  GW --> LLM["Stateless Direct LLM API (JSON Schema + Prompt Caching)\n2-Tier Routing: Fast LLM + Selective Frontier LLM\n(※ Real ZDR via Enterprise Provider Contract Only)"]
  GW --> DB[("PostgreSQL\nusers · attempts · learner_state · licenses · flags")]
  GW --> PAY["Web PG Checkout + Trial (E-Commerce Act Art. 17)"]
  UI --> RULES["ts-fsrs + Deterministic Rule Engine\nSPRT / Next-Day Mastery · Build a Sentence (0ms / $0)"]
  UI --> CDN["Object Storage + CDN\nVOA-Produced PD Audio · Pre-Rendered TTS ($0 Runtime)"]
```

### 1.1 Keep / Refactor / Defer Matrix

| Component | v3.0 Verdict | Rationale |
| :--- | :--- | :--- |
| **Node/TS Gateway + `ts-fsrs` + PostgreSQL** | **Keep (Phase 1)** | Node gateway p99 `<1ms`, `ts-fsrs` runs in microseconds; >99% of latency is external LLM I/O. |
| **Stateless Direct LLM API (2-Tier + Prompt Caching)** | **Keep (Phase 1 Core)** | OpenAI Agents API & Claude Managed Agents **do not support ZDR** and add session overhead. Stateless single calls + structured JSON + 2k-token rubric prefix caching keep TTFT `<2.0s` and enable contracted ZDR. |
| **Exact-Match Cache (`exact_match_cache`)** | **Keep (Renamed)** | Honestly named exact-match normalized cache (`p95 < 50ms`), replacing misleading "semantic cache" claim. |
| **Hermes Python Daemon & Flue Server Sandbox** | **Remove / Inline Pattern** | Hermes is a single-user personal agent vulnerable to memory poisoning. Learner state & mastery skills are stored cleanly in Postgres `learner_state` + pure TS functions. |
| **Jev (`System One` Model)** | **Defer (Phase 2 A/B)** | Vendor-reported latency is **70–500ms** (not `<40ms`), text-only, and `Noul` returns ONLY `noul` (0–1 float, **NO `confidence` field**). Re-evaluate in Phase 2 with human calibration queue first. |
| **Kokoro-82M Dynamic TTS & Self-Hosted GPUs** | **Defer (Phase 2, ≥500–1k Paid MAU)** | Kokoro is `fp32 ≈330MB / fp16 ≈165MB`, CPU RTF `0.535–0.564` (16–33s for long passages). Running 2× 24/7 HA GPUs costs `$1,095/mo` fixed ($21.90/user at 50 users). Use **pre-rendered CDN static audio + managed STT API** in Phase 1. |
| **Whisper / Forced Alignment & SymPy Sandbox** | **Defer (Phase 2)** | Standard Whisper strips fillers (`um/uh`) and cannot score phonemes (CrisperWhisper 1.0 weights are `CC BY-NC 4.0` non-commercial). Phase 1 VAD measures **silence & speaking time only**. |
| **Rust Core (`bandon-gateway`, `bandon-fsrs-wasm`)** | **Defer (Phase 3, ≥10k MAU)** | Promote only when gateway CPU/memory bottlenecks are measured at scale (archived in `rust-core/`). |

---

## 2. Domain Accuracy, UX Simplification & Mastery Fixes

### 2.1 Progressive Disclosure UX
- **3-Input Onboarding:** ① Target exam (`IELTS OSR` / `TOEFL 2026` / `GRE`) ② Test date (D-Day or OSR 60-day deadline) ③ Daily study time (`30/60/90 min`).
- **Mandatory Pre-Purchase IELTS OSR Eligibility Gate:**
  1. Computer-delivered original IELTS? (Paper test ineligible; Korea 100% computer-delivered since Mar 2026)
  2. Completable within **60 days** of original test? (1 skill, 1 retake per test)
  3. Accepted by target institution? (**⚠️ Explicit warning: Canada IRCC Express Entry & UK NMC do NOT accept OSR!**)
- **Home Flow:** Single **"Today's 3-Step Mission"** upfront; all 6 ratio sliders & autonomy toggles (`Auto-Pilot` capped at deterministic ±10%p with audit log & 1-click undo / `Co-Pilot` / `Manual`) tucked into `[Advanced Controls]`.

### 2.2 Exam-Specific Fixes
- **IELTS Writing (Phase 1 Primary):** Diagnostic → daily Top-2 **rubric-targeted phrasing suggestions (no score guarantee)** → rewrite same essay → criterion trend chart. Replaces memorized boilerplate with **structural slots + fresh sentence generation** and boilerplate reuse warnings.
- **TOEFL iBT 2026 (Phase 1 Secondary / Phase 2):**
  - Reading (50Q / ~30 min ≈ **36s/item**): Per-task pacing thresholds (`36s` for Daily Life vs `90s` for IELTS). Adds `Complete the Words` spelling drills and 100% synthetic `Read in Daily Life` texts.
  - Writing `Build a Sentence` (10Q): **Deterministic code grader (0ms / $0, zero LLM)**.
  - Speaking `Listen & Repeat` (7 sentences) & `Take an Interview` (4 pre-recorded prompts × 45s, **0s prep**): Removes prep timer; clearly labels dynamic follow-ups as **"Extended Practice"**.
- **Mastery Rule Fix:** Naive "3 in a row" lets a 60%-accurate learner pass 93% of the time within 20 items → upgraded to **3 consecutive + next-day 2/2 recheck (or SPRT: p0=0.60 vs p1=0.85)**.

---

## 3. Unit Economics Guardrails & Falsification Test

- **COGS Control:** Eliminates unbounded multi-turn Agentic loops (which spike heavy users to `$9.44/mo`). Enforces **2-tier LLM routing** (Fast LLM + selective Frontier LLM for Top-2 reviews) + **daily hard token cap**, holding Typical LLM cost to **`$0.34–$1.59/mo`**, with **`COGS / ARPU ≤ 15%`** and **`Cache Hit Rate ≥ 30%`** as hard launch KPIs.
- **Resolving the Short-Pass vs. LTV Contradiction:** Single 30k–40k KRW sprint passes cannot alone hit 120k–150k KRW LTV. Track **① 1-month English → 3-month GRE upsell conversion** and **② university/academy B2B seat licenses** explicitly alongside B2C.
- **Pre-Sale Falsification Experiment:** 300 qualified IELTS OSR visitors ("tested within 60 days + missed Writing band") on an A/B pre-sale page → **`< 2%` conversion = kill / `≥ 5%` = build Phase 1 / `2–5%` = extend by 300**.

---

## 4. Legal, Licensing & Privacy Checklist (Not Legal Advice; ⚖ = Counsel Review Required)

1. **Content Whitelist Fixed (Critical):**
   - **OpenStax REMOVED:** Current editions use `CC BY-NC-SA` and carry explicit notices prohibiting LLM/generative AI ingestion without prior written permission (`openstax.org` blocked in gateway).
   - **Updated Whitelist:** `BandOn Original` · `Public Domain` (VOA-produced strictly excluding AP/Reuters/AFP; NASA excluding 3rd-party assets) · `CC0` · `CC BY 4.0` (full TASL attribution + third-party caption filter) · **`CC BY-SA 4.0` for word lists only (NGSL/NAWL, with share-alike compliance)**.
   - **Kokoro / espeak-ng:** Retain Apache-2.0 notice for Kokoro; run `espeak-ng (GPLv3)` strictly server-side (never bundle in client app ⚖).
2. **Korea AI Basic Act (Effective Jan 22, 2026) Art. 31:** Prior generative AI notice in Terms and every `✦ AI-Generated` UI surface ⚖.
3. **Privacy (PIPA):** Drop unenforceable `X-ZDR-Enforced` header claim → rely on **stateless API calls + contracted enterprise provider ZDR**. Publish **PIPA Art. 28-8 cross-border transfer disclosures** in the Privacy Policy ⚖. Prepare **Art. 37-2 automated-decision explanations & human review** hooks for future B2B use. Treat regex PII masking as first-pass defense only; enforce retention/deletion schedules for personal examples & voice recordings.
4. **Consumer & Education Law:** Provide **E-Commerce Act Art. 17(6) free trial** + pro-rata refund rules for 5–7 day passes ⚖; verify **Lifelong Education Act Art. 33(2)** / Academy Act boundaries before paid launch ⚖.
5. **Advertising & Trademarks:** Remove all "+0.5/+1.0 band" gain claims → use **"rubric-targeted phrasing suggestions (no score guarantee)"**. Use TOEFL/IELTS descriptively with non-affiliation notice; clear `BandOn` trademark in KIPRIS Classes 9/41/42.

---

## 5. Statistically Valid Acceptance Criteria

| Area | v3.0 Acceptance Criterion (Sample Size & Decision Rule) |
| :--- | :--- |
| **Learning Efficacy (RCT)** | Randomized **immediate vs. 7-day delayed-start control** (`n ≥ 200/arm`, `d ≈ 0.28`, power `0.80`). Blind double-scored essay delta **95% CI lower bound > 0** *(70:30 vs 80:20 A/B cut from Phase 1)* |
| **AI Grading Quality (QWK)** | **≥ 200 double-scored human essays** per task type. QWK **95% CI lower bound `≥ 0.70`** and within `0.05` of human–human QWK *(no circular Jev-as-a-Judge)* |
| **Usability & 2-Label Clarity** | SUS `n ≥ 40` (**95% CI lower ≥ 68**) / 2-label comprehension task `n ≥ 60` (**95% CI lower ≥ 80%**) |
| **Policy & Mastery Fidelity** | Deterministic policy fidelity **100%** (10k property tests) / Mastery rule false-pass rate `≤ 5%` for 60%-accurate simulated learners and `≥ 80%` pass for 90% learners |
| **Error Tagging & Cliché Gate** | 4-cause accuracy `≥ 70%` on 200 labeled cases; boilerplate detector **PPV `≥ 0.60`** |
| **Latency, Cost & Bundle** | Server-measured **TTFT `p95 < 2.0s`**, Exact-Match cache **`p95 < 50ms`**, **`COGS/ARPU ≤ 15%`**, total first-load gzip (including vendor chunks) `~74–76 kB` |
| **Phase 2 SymPy Math QA** | **598 consecutive fault-free items** (95% confidence error rate `< 0.5%`) |

---

## 6. 8-Week Phase 1 Execution Plan

- **Week 1:** Wire 1 live stateless LLM (`server/llmClient.ts` → OpenAI/Gemini), manually audit 50 IELTS Task 2 JSON-schema reviews (0% schema failures).
- **Week 2:** Auth, web PG checkout, 3 pass tiers, legal terms (AI Basic Act Art. 31, PIPA Art. 28-8, E-Commerce Act Art. 17 trial/refund) + OSR eligibility gate.
- **Week 3:** 15-min diagnostic (showing estimate range / CI caveat) + Reading/Writing Top-3 weakness ranking (100% rule unit tests).
- **Week 4:** Reading rule loop (per-task pace target, SPRT / next-day recheck mastery) + initial self-authored passage pool.
- **Week 5:** Writing loop (Top-2 coaching → rewrite → re-score) + boilerplate reuse warning + kick off 200-essay human double scoring.
- **Week 6:** Server-timer TTFT p95 & per-user COGS telemetry dashboard.
- **Weeks 7–8:** Closed beta (randomized delayed-start) + pre-sale falsification report & Go/No-Go gate.


---

## 7. Local Open-Weight LLM Deployment & Commercial Licensing Strategy (Ollama · vLLM)

Running commercial-safe open-weight LLMs locally or inside a **South Korea VPC** solves three core risks at once: **$0 per-token API spend**, **zero cross-border PII transfer (PIPA Art. 28-8)**, and **genuine Zero Data Retention**.

### 7.1 Commercial Open-Weight Model Matrix (Enforced by Gateway)

| Model Tag | License | Commercial Use | Optimal BandOn Role |
| :--- | :--- | :--- | :--- |
| **`qwen3:1.7b`** / **`qwen2.5:3b`** | `Apache-2.0` | **✅ Allowed** | **Tier 1 Fast Router:** Grammar pre-checks, 4-cause error tagging, cliché filtering |
| **`qwen3:8b`** / **`qwen2.5:7b-instruct`** | `Apache-2.0` | **✅ Allowed** | **Tier 2 Standard Writing Coach:** Strict JSON Schema Top-2 rubric coaching & bilingual notes |
| **`gpt-oss:20b`** | `Apache-2.0` | **✅ Allowed** | **Tier 2+ Deep Grader:** Complex IELTS Task 2 / GRE AWA counterargument critique (fits 36GB unified memory) |
| **`phi3.5:3.8b`** / **`mistral:7b`** | `MIT` / `Apache-2.0` | **✅ Allowed** | Lightweight English-focused phrasing & offline fallback |
| **`exaone3.5:7.8b` / `32b`** | `Non-Commercial` | **⛔ Blocked** | **Non-commercial research only** — automatically blocked by BandOn commercial license gate |

### 7.2 Phased Open Hosting Strategy (Avoiding Fixed-Cost Traps)
- **Dev, 50-Essay QA & Private B2B Pilots (e.g., Apple M4 Max 36GB):** Run `ollama serve` + `npm run dev:full` with `qwen3:8b` / `gpt-oss:20b` (`format: JSON Schema`, `think: false`) for $0 inference benchmarking.
- **Early Public B2C (< 500 Paid MAU):** Avoid serving public traffic from a laptop or 24/7 HA GPUs (`$1,095/mo`); keep stateless cloud APIs + exact-match caching for $0 fixed GPU cost.
- **Scale & University/Academy On-Prem B2B (≥ 500–1,000 MAU):** Deploy **`vLLM` (`guided_json` + Automatic Prefix Caching)** on domestic Korean VPC GPUs for high-concurrency batching and full domestic data residency.
