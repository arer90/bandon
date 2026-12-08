# 밴드온 (BandOn) v2.0 — 통합 서비스 기획 · 기능 명세 · 2026 AI 아키텍처 계획서

> **문서 목적:** 본 문서는 **BandOn (TOEFL iBT 2026 · IELTS · GRE 1:1 맞춤 AI 학습 에이전트)**의 기존 기획서(`v1.0`)에 **Jev(System One 모델), Managed Agents API, AI 게이트웨이, Hermes Agent, Flue 하네스, 로컬 자연 음성(Kokoro-82M) + VAD, Rust 코어 및 경량화·가속화 설계**를 통합 반영한 v2.0 명세서입니다. 외부 AI 또는 전문가 리뷰어가 **기획 타당성·기술 현실성·과설계(Over-engineering) 위험·보안/저작권·PMF**를 객관적으로 평가할 수 있도록 현재 구현 상태와 향후 계획을 투명하게 구분해 작성했습니다.

---

## 0. 한눈에 보는 요약 & 기본 정보

- **서비스 이름:** 밴드온 (BandOn)
- **한 문장 정의:** **5일 · 7일 · 2주 · 1달 · 3달** 로드맵과 **TOEFL iBT(2026년 1월 개편) · IELTS · GRE** 3개 시험 트랙 위에서, **🔵 개인화(코드·DB 통제)** · **🟣 AI(생성·코칭)** · **🟢 검증/기반(Jev · SymPy · 오픈 라이선스)** · **🟡 사용자(승인·제어)**를 4색 인터페이스로 명확히 분리하고, **AI 게이트웨이 · Hermes 메모리 · Flue 내구성 하네스 · 로컬 Kokoro 음성**으로 안전하고 빠르게 구동하는 1:1 취약점 극복 학습 서비스.
- **핵심 타깃:** 해외 대학원(석·박사) · MBA · 교환학생 · 해외취업/이민 준비생 (초기 MVP: 시험 D-7~D-30 임박 20–30대 독학·어학원 병행 초·중급 수험생).
- **접근성 및 주도권 원칙:** 글자 크기 확대(`A-/A+`), 고대비 모드, 색약 배려 **색상+아이콘+라벨 동시 표기**, 자연 음성 읽기 기본 제공. 모든 비율·숙달 조건·AI 자율성은 스마트 기본값을 주되 사용자가 직접 조정.

### 🎨 문서 · 제품 UI 공통 4색 역할 구분 체계

| 색상 · 배지 | 담당 계층 | 핵심 책임 | 사용자 체감 의미 |
| :--- | :--- | :--- | :--- |
| **🔵 파랑 (`개인화`)** | 규칙 엔진 · `Hermes Learner State DB` · `FSRS` | 취약 벡터 · 비율/규칙 슬라이더 · `FSRS` 복습 간격 · 개인 템플릿/만능 예시 저장 | **내가 직접 통제하는 영역** (즉시 반영 · 환각 0%) |
| **🟣 보라 (`AI`)** | `Managed Agents API` (System 2 LLM) · 음성 생성 | 루브릭 첨삭 · `+0.5` 밴드 문장 업그레이드 · 변형 문항 · 면접관 꼬리질문 | **AI가 분석·제안하는 영역** (오류 신고 · 재생성 가능) |
| **🟢 초록 (`검증 · 기반`)** | `Jev(System One)` · `AI 게이트웨이` · `SymPy` · 오픈 소스 | 인젝션/암기 차단 · 오답 4원인 분류 · 단어 수/시간 규정 · GRE 수식 증명 · `PD`/`CC0`/`CC BY 4.0` 출처 | **객관적 사실 · 보안/품질 검증 영역** |
| **🟡 노랑 (`사용자`)** | 사용자 입력 · 승인 · 피드백 | 진단 · 비율/조건 조정 · Co-Pilot 1클릭 승인 · Layer 3 품질 신고 | **최종 결정권자 (Human-in-the-Loop)** |

---

## 1. 문제 정의 & 최신 시험 구조 대응

### 1.1 수험생이 겪는 5가지 핵심 문제
1. **눈으로만 보는 공부의 병목:** 단어장·문법책을 읽어도 제한 시간 내 Writing/Speaking 문장 출력으로 이어지지 않음.
2. **복붙 템플릿 감점 위험:** 시중 암기 템플릿을 그대로 쓰면 IELTS·GRE 채점 기준상 암기 답안(Memorized Script) 감점 위험.
3. **AI와 개인화의 불투명성:** 무엇이 내 오답 데이터 기반 규칙이고 무엇이 AI의 확률적 추정인지 구분되지 않으며, 과잉 원어민 수정과 제어권 부재로 신뢰 하락.
4. **기계적 TTS와 느린 AI 응답:** 부자연스러운 브라우저 기계음은 실제 시험(미국·영국 다국적 억양, 화자 번복) 대비에 한계가 있고, 모든 판정을 무거운 LLM에 맡기면 지연과 비용이 급증.
5. **높은 응시료와 어학↔GRE 데이터 단절:** 1회 응시료(\$185–\$250+) 부담이 큰 상황에서 어학 시험과 GRE를 별도 앱으로 준비하면 어휘·문법·예시 자산이 단절됨.

### 1.2 지원 시험 구조 (최신 공식 기준)
- **TOEFL iBT (2026년 1월 개편):** 실시험 약 90분 / 다단계 적응형 Reading(30m)·Listening(29m), 선형 Writing(23m: *Build a Sentence*·*Email*·*Discussion*), 단축 Speaking(8m: *Listen & Repeat*·*Take an Interview*) / Band 1–6(0.5 단위) + 0–120 환산 병기.
- **IELTS (Academic · General):** 총 약 2시간 45분 / L(30m)·R(60m)·W(60m Task 1·2)·S(11–14m) / Band 0–9(0.5 단위) · 공식 4대 루브릭 · One Skill Retake(OSR) 집중 지원.
- **GRE General (현행 단축형):** 총 1시간 58분 무휴식 / AWA(*Analyze an Issue* 30m, 0–6) + 섹션 적응형 Verbal(12+15, 130–170) + Quant(12+15, 130–170).

---

## 2. 핵심 기능 명세 (Core Product Features)

### 2.1 🔵 개인화 제어 패널 & 🟡 AI 자율성 3단계
모든 학습 비율과 규칙은 LLM이 임의로 바꾸지 않고 **결정론적 코드(`🔵 Personalization Policy`)**가 통제합니다.

| 제어 항목 | 🔵 스마트 기본값 (D-Day 연동) | 🟡 사용자 조정 범위 |
| :--- | :--- | :--- |
| **취약 유형 : 숙달/신규 비율** | 표준 `70:30` (5일 `85:15`, 3달 초반 `55:45`) | 슬라이더 `50:50` – `90:10` |
| **기초 빌드업 : 실전 문제 비율** | 초·중급 `40:60` / 단기 `20:80` | 슬라이더 `10:90` – `70:30` |
| **5영역 일일 시간 배분** | 과락 위험 영역 자동 우선 배분 | 영역별 드래그 고정 (R/L/W/S/Q) |
| **취약점 극복 완료 기준** | 변형 문항 **3연속 + 제한 시간 내 정답** | `2연속` / `3연속` / `5연속` · 타이머 엄격/여유 |
| **연속 오답 힌트 완화** | 2~4연속 오답 시 30초 핵심 원리 힌트 | `2연속(조기)` / `4연속` / `끄기` |
| **첨삭 깊이 · 습관어 · 배속** | 목표 +0.5 **핵심 2건** · 습관어 `ON` · `1.0x` | `핵심 2건`/`전체 정밀` · `ON/OFF` · `0.85x–1.2x` |

- **🟡 AI 자율성 3모드:** ① **Auto-Pilot** (미세 자동 조정) / ② **Co-Pilot (기본 권장)** (Jev 신뢰도 ≥ 0.75 통과 제안만 표시, 사용자 1클릭 승인) / ③ **Manual Lock** (AI 일정 변경 완전 잠금).

### 2.2 5단계 기간별 집중 로드맵 (학습 설계 가설)
> *주의: 로드맵 목표는 학습 설계 가설이며 BandOn은 특정 점수나 합격을 보장하지 않습니다.*

1. **⚡ 5일 초단기 (D-5 / IELTS OSR):** 취약 `85:15`, 새 단어장 생략 → 개인 템플릿 + 만능 예시 4개 + 치명 취약 Top 3 집중 → Day 5 1페이지 요약 노트.
2. **🔥 7일 단기압축 (D-7 과락 예방):** 취약 `80:20`, 취약 1–2영역 70% 집중 + 핵심 어휘 150개 + Day 6 실전 모의.
3. **🚀 2주 집중속성 (D-14 균형 완성):** 취약 `70:30`, 빌드업 `30:70` + 핵심 어휘 500개 + 핵심 문법 10종 + 루브릭 첨삭 10회 + 풀모의 3–4회.
4. **📈 1달 표준완성 (D-30 단계 도약):** 취약 `65:35`, 어휘 1,000개 + 발음 쉐도잉 + 매일 문장 만들기.
5. **🏛️ 3달 완성 · 병행 (D-90 어학→GRE 승계):** 어학 시험(1달)에서 쌓은 **Hermes `Learner State DB`(FSRS 어휘·문법·만능 예시)**를 GRE(2달)로 자동 승계.

### 2.3 기초 빌드업 6종 모듈 (Core Buildup Lab)
1. **① 개인화 모듈형 템플릿:** 시험별 골격에 내 경험 슬롯을 채우고, **`🟢 Jev Noul`**이 암기 상투어(`In today's modern society` 등) 감점 위험을 즉시 점검.
2. **② 필수 어휘 & 동의어 뭉치 (`FSRS`):** NGSL/NAWL/WordNet/GRE 고빈출(극성 `+`/`-`) 기반 `Again/Hard/Good/Easy` 망각곡선 복습.
3. **③ 발음 · 강세 · 명료도 Lab:** 원어민 억양 흉내가 아닌 **명료도(Intelligibility)** 중심 — 한국인 취약 음소(`r/l`, `f/p`, `v/b`, `th`) 및 강세·끊어 읽기(Chunking) 훈련.
4. **④ 내 경험 기반 만능 예시 뱅크:** 전공·직장·프로젝트 1줄 입력 → 환경·기술·교육·정책 주제 전환(Topic Pivoting) 문장 자동 생성 및 저장.
5. **⑤ 문장 만들기 & +0.5~1.0 밴드 업그레이드:** 오늘 FSRS 취약 어휘 + 취약 문법을 조합해 내 단문을 목표 수준으로만 한 단계 업그레이드하고 템플릿 슬롯에 즉시 저장.
6. **⑥ 시험 빈출 핵심 문법 10종 랩:** 시제 일관성·수일치·관사·관계절·분사구문 등 10종 반복 감점 문법 3분 교정.

### 2.4 취약점 집중 루프 (5영역) & 합법 오픈 콘텐츠 원칙
- **Reading / GRE Verbal:** 90초 초과 병목 탐지 + `Jev Choice` 4원인 태깅(`Vocab`/`Syntax`/`Trap`/`Time`) + 본문 근거 하이라이트 + `OpenStax(CC BY 4.0)`/`NASA(PD)` 기반 오리지널 변형.
- **Listening:** 다화자 번복 함정(`Actually/However`) 훈련 + **로컬 Kokoro-82M US/UK 자연 음성** + 배속 조절(`0.85x–1.2x`) + `VOA 자체 제작분(PD)`/오픈 텍스트 필터.
- **Writing / GRE AWA:** **🟢 결정론적 프리체크**(단어 수·문단·반론·예시) → **🟢 Jev 고속 사전 채점 & 암기 감지** → **🟣 Agents API 루브릭 첨삭**(사용자 깊이 설정 + 과잉 수정 억제).
- **Speaking (TOEFL 2026 Interview · IELTS Part 1–3):** **Web Audio VAD 실시간 침묵(`>2s`)·WPM·필러 비율 측정** + 취약 음소 분석 + **Kokoro 자연 음성 면접관 꼬리질문**.
- **GRE Quantitative Reasoning:** 4원인 추적(`영문 용어 오독`/`계산 실수`/`QC 반례 누락`/`개념 부족`) + **🟢 격리된 `Python + SymPy` 수식·QC 반례(`0`, 음수, `0 < x < 1` 분수) 결정론적 증명** 통과 문항만 출제.
- **저작권 화이트리스트 강제:** **`Public Domain` · `CC0` · `CC BY 4.0`**만 허용. 상업 언론사(CNN·NYT·BBC·NPR·The Economist), 공식 기출(ETS·Cambridge), `NC`/`ND` 라이선스(MIT OCW·TED 등) 자동 차단.

---

## 3. 2026 실전 AI 아키텍처 & 가속화·모듈화 설계 (v2.0 핵심 확장)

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

### 3.1 6대 핵심 AI · 시스템 구성 요소
1. **⚡ Jev (`System One` 비생성형 의사결정 모델 — `/v1/systemone`)**
   - 모든 판단을 느리고 비싼 생성형 LLM(System 2)에 맡기지 않고, 3대 프리미티브(`Noul`, `Choice`, `Score`)로 수십 ms 내에 확률적 판정을 수행합니다.
   - 역할: 프롬프트 인젝션 1차 차단(`Noul`), 암기 템플릿 감점 감지(`Noul`), Co-Pilot 제안 신뢰도 게이트(`Noul`), 4분류 오답 원인 태깅(`Choice`), Writing/Speaking 고속 사전 채점(`Score`).
2. **🤖 Managed Agents API (`/v1/agents/sessions`)**
   - System 2 언어 코칭(Writing 루브릭 분해, `+0.5` 밴드 문장 업그레이드, 1:1 코칭)을 세션 단위로 오케스트레이션하되, 항상 사용자의 `🔵 PersonalizationPolicy`를 강제 주입합니다.
3. **🛡️ AI 게이트웨이 (AI 애플리케이션 통합 보호)**
   - **PII 자동 마스킹:** 이메일·전화번호·주민등록번호 패턴을 LLM 전송 전 치환(한국 개인정보보호법 준수).
   - **Zero Data Retention (`X-ZDR-Enforced: true`):** 동의 없는 개인 데이터의 공용 모델 학습 영구 차단.
   - **비용·루프 방어 & 장애 폴백:** 일일 토큰 예산 상한 + 주 LLM 장애 시 **로컬 규칙 + FSRS/개인 템플릿 캐시**로 자동 폴백.
   - **오픈 라이선스 게이트:** 비허용 도메인/라이선스 자동 차단.
4. **🧠 Hermes Agent (고객·수험생 맞춤 1:1 에이전트)**
   - **영구 교차 세션 메모리:** `Learner State DB`(취약 벡터, 개인 템플릿, 만능 예시 뱅크, FSRS 덱) 유지.
   - **자가 학습 스킬 루프(Self-Improving Skills):** 수험생이 설정된 연속 정답(예: 3연속)을 달성하면 극복 전략을 개인 스킬로 자동 증류·등록.
   - **Blank Slate 최소 권한 도구 스코핑:** `fsrs_scheduler`, `template_slot_store`, `sympy_verifier`, `open_content_whitelist`만 허용하고 스크래퍼류는 영구 비활성화.
   - **어학→GRE 상태 승계 & 멀티채널:** 웹 앱 + 선택형 Telegram/Slack FSRS 리마인더.
5. **🪶 Flue Harness-First 런타임 (`'use agent'`)**
   - 에이전트를 순수 TypeScript 함수와 훅 조합(`useGatewayGuard`, `useSystemOne`, `useHermesMemory`, `useDurableCheckpoint`)으로 모듈화하여, 새로고침·네트워크 끊김 시에도 현재 문항·연속 정답·오답 횟수를 그대로 복구합니다.
6. **🎙️ 로컬 소형 자연 음성 (`Kokoro-82M`, Apache 2.0) + Native Web Audio VAD**
   - 브라우저 기계음 TTS 대신 약 82M 파라미터(~300MB 양자화)의 **Kokoro-82M** 로컬/엣지 서버로 미국(`af_heart`, `am_michael`)·영국(`bf_emma`, `bm_george`) 다화자 자연 음성을 생성합니다.
   - 대화형 번복 휴지 전처리 + 문장 청크 스트리밍(현재 문장 재생 중 다음 문장 프리페치) + 로컬 서버 미실행 시 브라우저 향상 음성 자동 폴백.
   - Speaking에서는 외부 의존성 없는 순수 Web Audio `AnalyserNode` VAD로 `>2s` 침묵·발화 시간·WPM·필러 비율을 객관 계측합니다.

### 3.2 🦀 Rust 핀포인트 적용 & 경량화·가속화 전략
> 전체를 Rust로 재작성하지 않고 **TypeScript(UI·Flue 오케스트레이션) + Rust(핫패스 2개 크레이트) + Python(Kokoro·SymPy)**의 실용적 하이브리드로 설계했습니다.

- **Rust AI 게이트웨이 (`rust-core/crates/bandon-gateway`, `Axum`+`Tokio`):** PII 정규식·인젝션 1차 가드·ZDR 헤더·라이선스 게이트를 **p99 추가 지연 `<1ms`**, 기존 대비 메모리 7–9배 절감 목표.
- **Rust FSRS WASM (`rust-core/crates/bandon-fsrs-wasm`, `wasm-bindgen`):** 브라우저 오프라인과 서버가 동일한 0ms FSRS 계산 수행(`opt-level = "z"`, `lto = true`, `strip = true`). Rust 미설치 환경에서는 동일 공식의 TS 폴백 브리지(`fsrsBridge.ts`) 자동 사용.
- **애플리케이션 가속화 3종:**
  1. **시맨틱 프리픽스 캐시 (`accelerator.ts`):** 동일 에세이/정책 재요청 시 **1ms 응답 · 0 토큰 소모**.
  2. **투기적 프리페치(Speculative Prefetch):** 현재 문항 풀이 중 다음 문항의 자연 음성 청크를 백그라운드에서 사전 준비(다음 클릭 0ms 대기).
  3. **라우트 코드 스플리팅 (`React.lazy` + Vite `manualChunks`):** 단일 번들 `287 kB(90 kB gzip)` → **초기 엔트리 `68.3 kB(24.8 kB gzip)`** + 탭별 `9–14 kB(3.4–5.4 kB gzip)` 온디맨드 로딩.

---

## 4. 현재 프로토타입 구현 현황 vs 향후 프로덕션 과제 (투명성 표)

> *외부 AI 평가 시 “이미 완성된 것”과 “시뮬레이션/스캐폴딩 상태”를 명확히 구분할 수 있도록 정리했습니다.*

| 영역 | 현재 구현 완료 (`bandon-mvp`) | 프로덕션 전환 시 남은 작업 |
| :--- | :--- | :--- |
| **UI & 4색 역할 체계** | 7개 인터랙티브 탭, 한·영 실시간 전환, `A-/A+`, 고대비, 코드 스플리팅 완료 (`tsc`/`vite build` 0에러) | 디자인 시스템 고도화, 실제 수험생 15–20명 SUS 사용성 테스트 |
| **Jev System One** | `/api/v1/systemone` 계약 및 `Noul`/`Choice`/`Score` 결정론적·휴리스틱 로컬 구현 + 플레이그라운드 완료 | 실제 TypeSafe AI Jev API 엔드포인트 또는 자체 파인튜닝 경량 분류기(DeBERTa/ModernBERT ONNX) 연동 |
| **Managed Agents API** | 정책 반영 Writing 첨삭·문장 업그레이드·Hermes 코치 + 시맨틱 캐시 + 장애 폴백 완료 | 실제 LLM(OpenAI Agents API / Gemini / Claude) 스트리밍 연결 + 프롬프트 프리픽스 캐싱 적용 |
| **AI 게이트웨이 & Rust** | TypeScript 게이트웨이 실행 완료 + `rust-core` 2크레이트(`bandon-gateway`, `bandon-fsrs-wasm`) 소스 작성 완료 | 대상 서버에 Rust 툴체인 설치 후 `cargo test`/`wasm-pack build` 및 실제 트래픽 부하 테스트 |
| **Hermes & Flue** | `localStorage` 기반 Durable 체크포인트, 자가 스킬 증류, Blank Slate 도구 스코핑, GRE 승계 구현 완료 | PostgreSQL / SQLite(OPFS) 영구 DB 어댑터 + 실제 Telegram/Slack 봇 웹훅 연결 |
| **Kokoro-82M & VAD** | `voice/kokoro_server.py` + 다화자/휴지 청킹 + Web Audio 실시간 VAD 구현 완료 | 모델 가중치(`kokoro-v1.0.onnx`) 배포 + `Faster-Whisper` 실제 STT/음소 정렬(Forced Alignment) 연결 |
| **GRE SymPy 검증** | UI 증명 카드 및 고정 검증 문항 구현 완료 | 격리 컨테이너(gVisor/Firecracker) 기반 동적 `Python + SymPy` 실행기 연동 |

---

## 5. 단계별 로드맵 · 수용 기준(Acceptance Criteria) · 단위경제 가설

### 5.1 현실적 3단계 구축 로드맵
- **Phase 1 — 초경량 웹 MVP (1–2개월):** 단일 시험(TOEFL 2026 또는 IELTS) 중심. 4색 제어 패널 + Reading/Listening 취약 루프 + 텍스트 Writing 루브릭 + AI 게이트웨이 + 시맨틱 캐시. *목표: PMF·유료 지불 의사 검증, 70:30 vs 80:20 A/B 테스트, UI 이해도(SUS ≥ 75).*
- **Phase 2 — 로컬 음성 · GRE 수리 · 모의고사 확장 (3–4개월):** Kokoro-82M 자연 음성 + Faster-Whisper STT/VAD(Mozilla Common Voice `CC0` WER < 15% 검증 선행) + 격리 `SymPy` GRE Quant + Rust AI 게이트웨이 승격 + Jev-as-a-Judge 주간 자동 회귀 테스트.
- **Phase 3 — 멀티 디바이스 · 3시험 올인원 완성 (안정화 이후):** 손글씨 OCR(1초 사용자 확인), Tauri(Rust)/모바일 앱 + 스마트워치 타이머, 완전 오프라인 `fsrs-rs` WASM 동기화, OpenTelemetry 관측성.

### 5.2 정량 수용 기준 (Acceptance Criteria)
- **학습 효과:** 파일럿 사전/사후 취약 영역 유의미 개선(`+15%` 또는 `+0.5` 밴드 개선군 비율 추적).
- **개인화 반영 & UI:** 사용자 비율/규칙 변경 다음 세션 반영률 **≥ 99%**, 4색 역할 이해율 **≥ 80%** (`SUS ≥ 75`).
- **AI 채점 신뢰도:** 인간 채점관 일치도 **Quadratic Weighted Kappa ≥ 0.75**, 과잉 수정 신고율 **< 5%**.
- **수리 · 저작권:** `SymPy` 검증 통과율 **≥ 99.5%**, 오픈 라이선스(`PD`/`CC0`/`CC BY 4.0`) 메타 검증 **100%**.
- **음성 · 지연 SLO:** 다국적 억양 영어 **WER < 15%**, 피드백 **TTFT p95 < 2.0초**, 캐시 히트 `< 50ms`.
- **보안 · 법규:** 한국 「개인정보 보호법」 준수(동의·암호화·파기·공용 학습 금지) + OWASP Top 10 for LLM 적대적 인젝션 테스트 통과.

### 5.3 수익 모델 & 단위경제 가설 (출시 전 검증 필요)
- **무료 티어:** 15분 진단 + 일일/주간 연습 세트 + 주 1회 템플릿/루브릭 첨삭 + 취약 1세트 피드백.
- **유료 단기 집중 패스 (응시료 \$185–\$250 대비 가성비 포지셔닝):** 5–7일 긴급/OSR · 2주 · 1달 · 3달 유학 올인원.
- **검증 목표 가설:** 목표 **LTV ≥ 120,000–150,000원**, 목표 **CAC ≤ 35,000–45,000원 (`LTV/CAC ≥ 3.0`)** — 사전 설문 및 랜딩페이지 지불 의사 테스트로 검증.

---

## 6. [부록] 다른 AI 평가용 체크 프롬프트 (Evaluation Guide)

다른 AI에게 이 문서를 평가받을 때 아래 질문들을 함께 입력해 비판적 리뷰를 받아보세요:
1. **과설계(Over-engineering) 위험:** 초기 MVP(1–2개월) 대비 Jev · Agents API · AI 게이트웨이 · Hermes · Flue · Kokoro · Rust 조합 중 **당장 빼야 할 것**과 **반드시 남겨야 할 것**은 무엇인가?
2. **UX 인지 부하:** 4색 체계(`🔵/🟣/🟢/🟡`) + 슬라이더 6종 + 자율성 3단계가 시험 D-14 임박 초·중급 수험생에게 오히려 피로감을 주지 않을지, 기본 온보딩을 어떻게 단순화해야 하는가?
3. **기술·비용 리스크:** `Kokoro-82M` + `Faster-Whisper` + System 1/2 하이브리드 구조의 실제 사용자 1인당 월간 추론 원가(COGS)와 레이턴시 병목 지점은 어디인가?
4. **차별화 & PMF:** 테스트글라이더·Magoosh·GregMat·ChatGPT 대비 수험생이 실제 지갑을 열 **단 하나의 킬러 기능(Wedge)**은 무엇인가?
5. **저작권·보안 사각지대:** `CC BY 4.0`/`Public Domain` 변형 지문 생성과 개인 음성/에세이 처리에서 놓친 법적·보안 리스크가 있는가?
