# BandOn Demo — 1:1 Personalized AI Study Agent (TOEFL 2026 · IELTS · GRE)

> **AX School — Build Your Agent 과제 제출 저장소 (Public Full-Stack Demo)**  
> **Live Web App (Vercel · 무슬립 0초 로딩):** https://bandon-ten.vercel.app/  
> **Live MCP Endpoint (JSON-RPC 2.0):** `https://bandon-ten.vercel.app/mcp` (`GET /mcp/tools`)  
> **Original Planning Gists:** [한국어 기획서 (Gist)](https://gist.github.com/arer90/cc73b36f727b339eaafb23c94d458753) · [English Plan (Gist)](https://gist.github.com/arer90/7b7f7d956802262027c6d50b63f3b549)

---

## 1. 누구를 위한 에이전트이고, 어떤 업무를 대신하는지

### 대상 사용자 (Target Users)
- **TOEFL iBT (2026년 1월 개편)**, **IELTS Academic / One Skill Retake(OSR)**, **단축형 GRE**를 혼자 준비하는 **해외 대학원·MBA·교환학생·이민 독학 수험생**
- 고가 학원·1:1 첨삭 없이도 시험까지 남은 기간(**5일 · 7일 · 2주 · 1달 · 3달**) 안에 취약 유형을 정확히 진단하고, 본인에게 익숙한 키워드·문법·예시로 Writing/Speaking 고득점 답안을 완성하고 싶은 수험생

### 에이전트가 대신 수행하는 핵심 업무
1. **2단계 15분 실력 진단 자동화 (5종 랜덤 문제지 Form A~E)**
   - **1단계(12분 하드 세션):** RC · LC · WR · SP(또는 GRE VR · QR · AWA) 각 어려운 1세션(3분 제한)으로 현재 실력 측정
   - **2단계(시간 제한 없음):** 기초 어휘 · 핵심 문법 · 문장해독을 셔플 출제해 할 수 있을 만큼 풀며 기초 체력 파악
2. **파트별 공식 4대 평가 항목표 자동 분석**
   - 단순 오답 나열이 아니라 시험·파트별 **4대 공식 채점 기준**을 최근 풀이 기록 기준으로 실시간 집계·시각화
3. **🔵 개인화(통제) · 🟣 AI(제안) · 🟢 검증(사실) · 🟡 사용자(승인) 4색 분리 제어 + "From BandOn" 데일리 브리핑**
   - 취약 비율(`50:50`–`90:10`), 빌드업 비율, 숙달 조건(`2/3/5연속`), 힌트 완화(`2/4연속/없음`), 첨삭 깊이(`핵심 2건` vs `전체 정밀`)와 **AI 자율성 3모드(`자동 맞춤` · `제안 후 승인` · `직접 고정`)** 지원
4. **기초 빌드업 6종 + 내 키워드·문법 기반 AI 개인 템플릿 공동 제작**
   - 파트별 독학 실전 비법 16선(파트당 4선), 6개 주제 18종 키워드·연어, 12종 문법 뼈대, 20개 핵심 동사/어휘를 조합해 AI가 개인 맞춤형 Writing/Speaking 템플릿(`도입 / 반론·양보 / 근거·사례 / 결론`)을 생성·축적
5. **실전 CBT 시험 환경 + 20초 취약점 교정 클리닉 + 180개 기출 어휘 FSRS + D-Day 캘린더(.ics)**
   - 사전 렌더링된 신경망 사람 음성 16개(0ms 자동 재생), Speaking 자동 카운트다운 + 실시간 Web Speech 음성 인식(STT) + 내 목소리 녹음 재생, 실전학습과 100% 분리된 20초 교정 클리닉 11종, 180개 고유 기출 학술 어휘 FSRS, D-Day 학습 캘린더(`.ics` 내보내기)

---

## 2. 진행 상황: 지금 되는 것과 아직 안 되는 것

### ✅ 지금 작동하는 것 (Working Now on `https://bandon-ten.vercel.app/`)
- **풀스택 배포 (Vercel 무슬립 서버리스 + Render Docker 양쪽 지원):**
  - **`vercel.json` + `api/index.ts`**: Vercel에 연결하면 프론트엔드·16개 사람 음원·Express API·`/mcp`가 **15분 슬립 없이(0초 로딩)** 즉시 동작합니다. (Render Docker `https://bandon.onrender.com/`도 그대로 지원)
  - 로컬 실행 시 **Ollama(`qwen3:8b`, `gpt-oss:20b`)** 또는 **내 PC 로그인 구독 CLI(`claude` · `codex` · `agy`, 로컬 전용)** 선택 가능, 클라우드 배포 시 **`GROQ_API_KEY` → `GEMINI_API_KEY` → `HF_TOKEN`** 및 선택형 메모리 전용 **BYOK** 지원
- **계정 로그인 · 멀티 디바이스 동기화 & 산타급 학습 UX (`src/`):**
  - **Supabase Auth + PostgreSQL 클라우드 동기화 (`supabase/schema.sql`, `AccountAuthModal.tsx`)**: Google/이메일 로그인 + RLS 보안 자동 동기화 + 오프라인 JSON 백업/복원 지원
  - **2PL-IRT 적응형 실력 추정 & 3분 집중 스프린트 (`irtAdaptive.ts`, `MicroSprintModal.tsx`)**: Fisher Information 기반 취약 5문항 고속 훈련 + 실시간 점수 추이 스파크라인 + TOEFL 2026 듀얼 점수(`Band 1–6 / 0–120`)
  - **인라인 단어별 Writing Diff (`WritingDiffView.tsx`)** + **풀이 중 `집중 모드`** + **본문 근거(`evidenceSpan`) 형광펜 하이라이트** + **모바일 하단 네비게이션 바** + **Blind-Solve 검증 사전 캐시 오픈 문제 은행 (`verifiedOpenBank.json`, `npm run bank:verify`)**
- **프론트엔드 CBT 학습 경험 전체 (`src/`):**
  - 첫 화면 시험(TOEFL 2026 · IELTS · GRE) 및 집중 영역 잠금, 5단계 기간별 로드맵(`5d` · `7d` · `2w` · `1m` · `3m`), 다크/라이트 모드 · 한/영 전환 · 큰 글씨 접근성 · `BandOn Demo` 로고 홈 복귀 · `[초기화]` 버튼
  - **5종 랜덤 2단계 15분 진단** (`Form A~E` × 16개 신경망 사람 음성 MP3)
  - **실전 학습:** 모든 지문·문항에 **🟢 오픈 라이선스 출처 배지(`NASA·NOAA PD`, `PLOS ONE CC BY 4.0`, `Our World in Data CC BY 4.0`, `VOA PD`, `Project Gutenberg PD`)** 적용 + AI Gateway 저작권 검증을 거친 **`🟢 오픈 소스 새 문제 생성`**(`POST /api/v1/open-content/generate-item`), TOEFL LC 100% 객관식, RC/LC 세부 유형 필터, 빈 에디터 Writing + AI 키워드 템플릿 생성기, 중앙 집중형 자동 타이머 + 실시간 Web Speech API 음성 인식(STT) + `MediaRecorder` 녹음 재생 Speaking
  - **모의고사 10세트(시험별)** + 저작권 준수 공식 기출 외부 링크 (`PLOS ONE`, `NASA`, `Our World in Data`, `VOA`, `Project Gutenberg` 라이선스 화이트리스트 검증기 포함)
  - **취약점 처방:** 실전학습과 100% 분리된 20초 교정 클리닉(11종), 파트별 비법 16선, 실제 발화 단어 기반 맞춤 발음·강세 코칭, **180개 오픈 라이선스 학술 어휘 FSRS**(NGSL·NAWL) + **실시간 Wiktionary(CC-BY-SA) 오픈 영영사전 조회 및 내 FSRS 단어장 즉시 추가**
- **AX School 5대 에이전트 아키텍처 — 별도 콘솔 탭 없이 학습 화면 내부에서 실작동 (`server/` · `src/engines/`):**
  - 별도의 보여주기식 개발자 콘솔 탭을 두지 않고, 수험생이 실제로 쓰는 **개인 보드 · 실전 학습 · 취약점 처방** 화면 뒤에서 5대 엔진이 유기적으로 동작합니다.
  - **ChatGPT App Extension / MCP (`server/mcpExtension.ts`)**: `POST https://bandon.onrender.com/mcp` JSON-RPC 2.0 엔드포인트, 5개 MCP Tool의 `content` + `structuredContent` 반환, `public/.well-known/ai-plugin.json` 매니페스트
  - **AI Gateway (`server/gateway.ts`, `src/engines/aiGateway.ts`)**: 오픈 라이선스 화이트리스트(`CC BY 4.0`/`CC0`/`PD`만 허용) 검증, 메타데이터 추적, 5분 TTL 캐싱, 분당 30회 Rate Limiting, DLP PII 마스킹(이메일·전화·주민번호), Jev `Noul` 프롬프트 인젝션 차단, 재시도(2회)+자동 폴백, 작업 복잡도 기반 자동 라우팅
  - **Agent API (`server/agentApi.ts`)**: 개인 보드의 **D-Day 학습 캘린더(`.ics` 내보내기)** 및 **1:1 학습 방향 즉시 조정**(`sessions`, `turns`, `steer`, `cancel`), 취약점 처방의 **실시간 오픈 영영사전 조회(`dictionaryapi.dev`)**, 샌드박스 문서 읽기
  - **Jev 5대 프리미티브 (`src/engines/jevSystemOne.ts`, `POST /api/v1/jev/evaluate`)**: `noul`(확률 전용), `choice`, `score`, `semantic_find`(207개 오픈 학습 자산 의미 검색), `json_content`(스키마 검증 JSON 추출) + `confidence` 보정
  - **Flue React SDK (`src/engines/flueSdk.ts`)**: `usePersistentState`(학습 기록·템플릿·단어장 영속화), `useInitialData`(D-Day 캘린더 자동 로딩), `useModel`(로컬/HF 모델 상태 관리), AI Gateway 보호 병렬 3-Subagent 오케스트레이션

### 🚧 아직 안 되는 것 / 향후 과제 (Phase 2–3 Roadmap)
- **실시간 Python `SymPy` 서버 샌드박스 실행:** 현재 GRE Quant QC 반례(`0`, 음수, 분수 등) 검증 시각화 SVG와 Blind-Solve 검증 문항이 구현되어 있으며, 사용자 임의 수식을 실시간 실행하는 격리 Python `SymPy` 컨테이너는 Phase 2 예정입니다.
- **음소 단위 Forced Alignment 발음 정밀 채점 (`Wav2Vec2` / `Faster-Whisper` / Azure Pronunciation):** 현재는 브라우저 Web Speech API 실시간 STT + 발화 단어 기반 강세·IPA·VAD 침묵 분석을 제공하며, 음소 강제 정렬 API는 Phase 2 예정입니다.
- **카메라 손글씨 OCR(1초 확인 UI) · 네이티브 모바일 앱 · 실제 Google Calendar OAuth 쓰기:** 기획서 Phase 3 범위로, 현재는 모바일 하단 탭 반응형 웹 + 표준 `.ics` 캘린더 내보내기까지 구현되어 있습니다.

---

## 3. 원안 기획서(Gist) 반영 점검 매트릭스

최초 설계한 [BandOn 기획서 Gist](https://gist.github.com/arer90/cc73b36f727b339eaafb23c94d458753) 항목별 현재 구현 반영 여부입니다.

| 기획서 핵심 항목 | 상태 | 구현 내용 및 파일 위치 |
|---|:---:|---|
| **4색 역할 분리 체계 (`🔵 개인화` · `🟣 AI` · `🟢 검증` · `🟡 사용자`)** | ✅ 반영 | 색상+아이콘+라벨 동시 표기 배지 ([`RoleBadge.tsx`](src/components/RoleBadge.tsx), [`DashboardView.tsx`](src/components/DashboardView.tsx)) |
| **3개 시험 트랙 (TOEFL 2026 · IELTS/OSR · 단축형 GRE)** | ✅ 반영 | 시험별 최신 구조·점수체계·집중 영역 잠금 ([`ExamOnboardingView.tsx`](src/components/ExamOnboardingView.tsx), [`bandonData.ts`](src/data/bandonData.ts)) |
| **5단계 기간별 로드맵 (5일 · 7일 · 2주 · 1달 · 3달)** | ✅ 반영 | 기간별 기본 취약/빌드업 비율 자동 연동 + D-Day `.ics` 캘린더 ([`bandonData.ts`](src/data/bandonData.ts), [`server/agentApi.ts`](server/agentApi.ts)) |
| **15분 진단 테스트 + 파트별 공식 4대 평가 항목표** | ✅ 반영 | 5종 랜덤 문제지(Form A~E) 2단계 진단 + 4대 기준 매트릭스 ([`DiagnosticView.tsx`](src/components/DiagnosticView.tsx), [`rubricEvaluation.ts`](src/data/rubricEvaluation.ts)) |
| **사용자 제어 패널 & AI 자율성 3모드 (Auto/Co-Pilot/Manual)** | ✅ 반영 | 취약 비율·숙달 조건·힌트 완화·첨삭 깊이·자율성 모드 실시간 제어 ([`DashboardView.tsx`](src/components/DashboardView.tsx)) |
| **기초 빌드업 6모듈 (템플릿·FSRS 어휘·발음·예시·문장·문법)** | ✅ 반영 | AI 키워드 템플릿, 180단어 FSRS, 발화 맞춤 발음, 6주제 18연어, 12문법 뼈대 ([`WritingCoachView.tsx`](src/components/WritingCoachView.tsx), [`WeaknessPrescriptionView.tsx`](src/components/WeaknessPrescriptionView.tsx), [`vocabBank.ts`](src/data/vocabBank.ts)) |
| **취약점 집중 개선 루프 (실전학습과 분리된 교정 클리닉)** | ✅ 반영 | 20초 교정 클리닉 11종 + 연속 정답/페이스 추적 + FSRS 재점검 ([`WeaknessPrescriptionView.tsx`](src/components/WeaknessPrescriptionView.tsx)) |
| **합법 오픈 콘텐츠 화이트리스트 & 저작권 보호** | ✅ 반영 | `Public Domain`/`CC0`/`CC BY 4.0`만 허용, `NC`/`ND`·언론사/기출 스크래핑 차단 ([`aiGateway.ts`](src/engines/aiGateway.ts), `POST /api/gateway/license-check`) |
| **접근성 (큰 글씨 · 다크/라이트 대비 · 한/영 · 신경망 TTS)** | ✅ 반영 | 헤더 접근성 토글 + 사전 렌더링 신경망 사람 음성 16개 MP3 ([`App.tsx`](src/App.tsx), [`AudioPlayerBar.tsx`](src/components/AudioPlayerBar.tsx)) |
| **보안·프라이버시 (DLP PII 마스킹 · 프롬프트 인젝션 방어 · ZDR)** | ✅ 반영 | AI Gateway DLP/Noul 가드레일 + 보안 HTTP 헤더 + 키 미노출 검증 ([`server/gateway.ts`](server/gateway.ts), [`server/index.ts`](server/index.ts)) |
| **GRE `SymPy` 수리 검산** | 🟡 데모 | QC 반례(0/음수/분수) 증명 시각화 SVG 반영; 격리 Python 컨테이너 실시간 실행은 Phase 2 ([`ExamSectionPracticeView.tsx`](src/components/ExamSectionPracticeView.tsx), [`ExamVisuals.tsx`](src/components/ExamVisuals.tsx)) |
| **음소 Forced Alignment · 손글씨 OCR · 클라우드 DB · 모바일 앱** | 🚧 예정 | 기획서 Phase 2–3 확장 범위 (현재 웹 STT/VAD + `localStorage` + 반응형 웹 지원) |

---

## 4. AX School 강의 핵심 개념 적용 매핑

| 강의 모듈 | 적용 항목 | 구현 파일 및 엔드포인트 |
|---|---|---|
| **ChatGPT App Extension / MCP** | MCP Tool, Live HTTPS Endpoint, `structuredContent`, Global Entry Point, Plugin Manifest | [`server/mcpExtension.ts`](server/mcpExtension.ts), [`public/.well-known/ai-plugin.json`](public/.well-known/ai-plugin.json), `POST /mcp`, `GET /mcp/tools` |
| **AI Gateway** | Metadata, TTL Caching, Rate Limiting, Retries & Fallbacks, DLP/Guardrails, Auto-Routing | [`server/gateway.ts`](server/gateway.ts), [`src/engines/aiGateway.ts`](src/engines/aiGateway.ts), `GET /api/v1/gateway/telemetry` |
| **Agent API** | Agents, Sessions, SSE Events, Steering, Cancelling, Environments/Files, Calendar, External API | [`server/agentApi.ts`](server/agentApi.ts), `/api/v1/agents`, `/api/v1/sessions/:id/{turns,events,steer,cancel}`, `/api/v1/environments/files`, `/api/v1/tools/{calendar.ics,web-search}` |
| **Jev** | `noul`, `choice`, `score`, `semantic_find`, `json_content`, `confidence` | [`src/engines/jevSystemOne.ts`](src/engines/jevSystemOne.ts), `POST /api/v1/jev/evaluate` |
| **Flue** | `useInitialData`, `usePersistentState`, `useModel`, Securing Agents, Skills/MCP, Subagents | [`src/engines/flueSdk.ts`](src/engines/flueSdk.ts), [`src/App.tsx`](src/App.tsx), [`src/components/DashboardView.tsx`](src/components/DashboardView.tsx) |

---

## 5. 배포 구조 (Render Free Docker + 무료 AI API) 및 로컬 실행

### 클라우드 배포 구조 (Vercel 무슬립 권장 · Render Docker 지원 + Supabase 로그인)
1. **Vercel 무슬립 배포 (권장 · ₩0 · 0초 로딩):**
   - [Vercel](https://vercel.com/new)에서 이 GitHub 저장소(`arer90/bandon`)를 Import하면 [`vercel.json`](vercel.json) + [`api/index.ts`](api/index.ts)가 자동으로 인식되어 슬립 없는 Edge CDN + Serverless API/MCP로 배포됩니다.
   - Vercel Environment Variables에 **`GROQ_API_KEY`** (또는 `GEMINI_API_KEY`)를 추가하면 실시간 AI 채점이 즉시 켜집니다.
2. **Supabase 계정 로그인 & 멀티 디바이스 동기화 (선택 · ₩0):**
   - 무료 Supabase 프로젝트 생성 → SQL Editor에서 [`supabase/schema.sql`](supabase/schema.sql) 1회 실행 → `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`를 Vercel/Render 환경 변수에 등록하면 Google/이메일 로그인과 클라우드 자동 동기화가 활성화됩니다.
3. **내 PC 로컬 구독 CLI 모드 (`claude` · `codex` · `agy`):**
   - 로컬 실행(`npm run dev:full`) 시 상단 **`[계정 · AI]`** 버튼에서 내 PC에 로그인된 구독 CLI를 선택해 API 과금 없이 채점할 수 있습니다. *(약관 보호를 위해 클라우드 배포 환경에서는 자동 차단됨)*

### 로컬 실행 및 검증 방법

```bash
# 1) 환경 변수 예시 복사 (실제 토큰/키는 .env에만 보관하고 절대 커밋 금지)
cp .env.example .env

# 2) 의존성 설치 및 풀스택 실행 (Vite :5173 + Express/MCP/Agent API :8787)
npm install
npm run dev:full

# 3) 타입 검사 · 프로덕션 빌드 · 전체 테스트 (엔진 14 + HTTP 8 + 오픈 문제 은행 검증)
npm run typecheck
npm run build
npm run test:engines
npm run test:http
npm run bank:verify
```
