# BandOn Demo — 1:1 Personalized AI Study Agent (TOEFL 2026 · IELTS · GRE)

> **AX School — Build Your Agent 과제 제출 저장소 (Public Demo)**  
> **Live Demo (GitHub Pages):** https://arer90.github.io/bandon/ *(배포 후 활성화)*

---

## 1. 누구를 위한 에이전트이고, 어떤 업무를 대신하는지

### 대상 사용자 (Target Users)
- **TOEFL iBT (2026년 1월 개편)**, **IELTS Academic / One Skill Retake(OSR)**, **단축형 GRE**를 혼자 준비하는 **유학·대학원·MBA 독학 수험생**
- 고가 학원·과외 없이도 짧은 기간(5일~3개월) 안에 자신의 취약 영역을 정확히 찾고, 본인에게 익숙한 키워드·문법으로 Writing/Speaking 고득점 템플릿을 완성하고 싶은 수험생

### 에이전트가 대신 수행하는 핵심 업무
1. **2단계 15분 실력 진단 자동화 (5종 랜덤 문제지 Form A~E)**
   - **1단계(12분 하드 세션):** RC · LC · WR · SP 각 어려운 1세션(3분 제한)을 치러 현재 실력을 측정
   - **2단계(시간 제한 없음):** 기초 어휘 · 핵심 문법 · 문장해독을 셔플 출제해 할 수 있을 만큼 풀며 기초 체력 파악
2. **단순 오답 나열 대신 파트별 공식 4대 평가 항목표 자동 채점**
   - 각 파트(RC·LC·WR·SP / GRE VR·QR·AWA)의 **4대 공식 채점 기준**을 최근 풀이 기준으로 실시간 평가
3. **🔵 내 설정(파랑) vs 🟣 AI 추천(보라) 분리 제어 + "From BandOn" 데일리 브리핑**
   - `[자동 맞춤 모드]` · `[제안 후 승인 모드]` · `[직접 설정 모드]` 3가지 제어 방식 지원
4. **독학 실전 비법 4선 + 내 키워드·문법 기반 AI 개인 템플릿 공동 제작**
   - 사전에 준비된 파트별 비법(16종)과 사용자가 고른 6개 주제 18종 키워드·연어, 12종 문법 뼈대를 조합해 로컬 AI가 개인 맞춤형 Writing/Speaking 템플릿 슬롯(`도입 / 반론·양보 / 근거·사례 / 결론`)을 생성·축적
5. **실전 CBT 시험 환경 + 20초 취약점 교정 클리닉 + D-Day 캘린더(.ics)**
   - 사전 렌더링된 신경망 사람 음성 16개(0ms 자동 재생), Speaking 자동 카운트다운 + 실시간 Web Speech 음성 인식(STT), 실전학습과 100% 분리된 20초 교정 클리닉, **180개 기출 핵심 어휘 FSRS**, D-Day 학습 캘린더(`.ics` 내보내기) 및 문서 읽기/외부 사전 API 도구 연동

---

## 2. 진행 상황: 지금 되는 것과 아직 안 되는 것

### ✅ 지금 작동하는 것 (Working Now)
- **프론트엔드 CBT 학습 경험 전체** (`src/`):
  - 첫 페이지 시험·집중 영역 잠금, 3모드 AI 제어 + `From BandOn` 배너, 파트별 4대 평가 항목 매트릭스
  - **5종 랜덤 2단계 15분 진단** (`Form A~E` × 16개 신경망 사람 음성 MP3 0ms 자동 재생)
  - **실전 학습:** TOEFL LC 100% 객관식 교정, RC/LC 세부 유형 필터, 빈 에디터 Writing + AI 키워드 템플릿 생성기, 중앙 집중형 자동 타이머 + 실시간 Web Speech API 음성 인식(STT) + 내 목소리 녹음 재생 Speaking
  - **모의고사 10세트(시험별)** + 저작권 준수 공식 기출 외부 링크
  - **취약점 처방:** 실전학습과 완전 분리된 20초 교정 클리닉(11종), 파트별 비법 16선, 실제 발화 단어 기반 맞춤 발음·강세, **180개 고유 기출 학술 어휘 FSRS(검색·6카테고리·연어·예문)**
- **AX School 5대 에이전트 아키텍처 실구현** (`server/` · `src/engines/` · `에이전트 콘솔` 탭):
  - **ChatGPT App Extension / MCP (`server/mcpExtension.ts`)**: `POST /mcp` JSON-RPC 2.0 엔드포인트, 5개 MCP Tool(`bandon_get_study_calendar`, `bandon_read_study_docs`, `bandon_lookup_vocab`, `bandon_jev_evaluate`, `bandon_route_next_drill`)의 `content` + `structuredContent` 반환, `public/.well-known/ai-plugin.json` 매니페스트 및 Tunnel URL 연동 준비
  - **AI Gateway (`server/gateway.ts`, `src/engines/aiGateway.ts`)**: 메타데이터 추적, 5분 TTL 응답 캐싱, 분당 30회 슬라이딩 윈도우 Rate Limiting, DLP PII 마스킹(이메일·전화·주민번호), Jev `Noul` 프롬프트 인젝션 차단, 재시도(2회)+자동 폴백, 작업 복잡도 기반 자동 라우팅(`qwen3:8b` ↔ `gpt-oss:20b`)
  - **Agent API (`server/agentApi.ts`)**: 4개 전문 에이전트 레지스트리(`GET /api/v1/agents`), 세션 생성·조회(`POST/GET /api/v1/sessions`), 실시간 SSE 이벤트 스트림(`GET /api/v1/sessions/:id/events`), **실시간 방향 전환 Steering(`POST /steer`)** 및 **`AbortController` 실행 중단 Cancelling(`POST /cancel`)**, 샌드박스 문서 읽기(`GET /api/v1/environments/files`), **D-Day 학습 캘린더 JSON/`.ics` 다운로드**, 외부 사전 REST API 연동(`dictionaryapi.dev`)
  - **Jev 5대 프리미티브 (`src/engines/jevSystemOne.ts`, `POST /api/v1/jev/evaluate`)**: `noul`(확률 전용), `choice`, `score`, `semantic_find`(207개 학습 자산 의미 검색), `json_content`(스키마 검증 JSON 추출) + `confidence` 보정
  - **Flue React SDK (`src/engines/flueSdk.ts`)**: `usePersistentState`, `useInitialData`, `useModel`, AI Gateway 보호 병렬 3-Subagent 오케스트레이션(`DiagnosticSubagent`, `VocabSubagent`, `CalendarSkillSubagent`)
- **로컬 오픈웨이트 LLM 실추론 (`server/llmClient.ts`)**: 상업 안전(Apache-2.0) 검증 상위 2개 모델(`qwen3:8b`, `gpt-oss:20b`) 실연동 및 자동 폴백

### 🚧 아직 안 되는 것 / 향후 과제 (Not Yet Implemented)
- **멀티 디바이스 클라우드 DB 및 회원 인증:** 현재 학습 기록·개인 템플릿은 브라우저 `localStorage`와 인메모리 세션에 저장됩니다. (향후 Supabase Postgres + Auth 연동 예정)
- **정적 GitHub Pages 단독 호스팅 시 백엔드 LLM/MCP 상시 실행:** 정적 페이지에서는 UI·16개 사람 음원·180단어 FSRS·클라이언트 Jev/Flue 프리뷰가 동작하며, 실시간 로컬 Ollama 채점과 `/mcp`·SSE 백엔드는 `npm run dev:full`(또는 Cloud API 서버 배포) 실행 시 활성화됩니다.
- **음소 단위 Forced Alignment 발음 정밀 채점:** 현재는 발화 단어 기반 강세·IPA·VAD 침묵 분석을 제공하며, Wav2Vec2/WhisperX 음소 강제 정렬은 Phase 2 예정입니다.
- **실제 Google Calendar OAuth 양방향 쓰기:** 현재는 표준 `.ics` 캘린더 파일 생성·내보내기(Apple/Google Calendar 즉시 임포트 가능)까지 구현되어 있으며 OAuth 직접 쓰기는 추후 확장 예정입니다.

---

## 3. AX School 강의 핵심 개념 적용 매핑

| 강의 모듈 | 적용 항목 | 구현 파일 및 엔드포인트 |
|---|---|---|
| **ChatGPT App Extension / MCP** | MCP Tool, Tunnel URL, `structuredContent`, Global Entry Point, Plugin Manifest | [`server/mcpExtension.ts`](server/mcpExtension.ts), [`public/.well-known/ai-plugin.json`](public/.well-known/ai-plugin.json), `POST /mcp`, `GET /mcp/tools` |
| **AI Gateway** | Metadata, TTL Caching, Rate Limiting, Retries & Fallbacks, DLP/Guardrails, Auto-Routing | [`server/gateway.ts`](server/gateway.ts), [`src/engines/aiGateway.ts`](src/engines/aiGateway.ts), `GET /api/v1/gateway/telemetry` |
| **Agent API** | Agents, Sessions, SSE Events, Steering, Cancelling, Environments/Files, Calendar, External API | [`server/agentApi.ts`](server/agentApi.ts), `/api/v1/agents`, `/api/v1/sessions/:id/{turns,events,steer,cancel}`, `/api/v1/environments/files`, `/api/v1/tools/{calendar.ics,web-search}` |
| **Jev** | `noul`, `choice`, `score`, `semantic_find`, `json_content`, `confidence` | [`src/engines/jevSystemOne.ts`](src/engines/jevSystemOne.ts), `POST /api/v1/jev/evaluate` |
| **Flue** | `useInitialData`, `usePersistentState`, `useModel`, Securing Agents, Skills/MCP, Subagents | [`src/engines/flueSdk.ts`](src/engines/flueSdk.ts), [`src/App.tsx`](src/App.tsx), [`src/components/AgentSystemLabView.tsx`](src/components/AgentSystemLabView.tsx) |

---

## 4. 로컬 실행 및 검증 방법

```bash
# 1) 환경 변수 예시 확인 (실제 API 키는 .env에만 두고 GitHub에 절대 커밋하지 마세요)
cp .env.example .env

# 2) 의존성 설치 및 풀스택 실행 (Vite :5173 + Express/MCP/Agent API :8787)
npm install
npm run dev:full

# 3) 타입 검사 · 빌드 · 핵심 엔진 검증 테스트
npm run typecheck
npm run build
npm run test:engines
```

### 외부 MCP / ChatGPT App Extension 연결 (Tunnel URL)
```bash
cloudflared tunnel --url http://localhost:8787
# 발급된 https://...trycloudflare.com/mcp 를 MCP Global Entry Point로 등록
```

---

## 5. Hugging Face Spaces (무료 24시간 풀스택 + 실시간 AI 채점 배포)

`Dockerfile`이 포함되어 있어 Hugging Face 무료 **Docker Space**에 올리면 **프론트엔드 + Express Agent API + `/mcp` 서버 + 16개 사람 음원 + Hugging Face Inference API(`Qwen/Qwen3-8B` / `openai/gpt-oss-20b`) 실시간 AI 채점**이 한 번에 24시간 동작합니다.

1. Hugging Face에서 새 **Space** 생성 → **SDK: `Docker` (Blank)** · **Hardware: `CPU basic (free)`** 선택
2. **Space → Settings → Variables and secrets → New secret** 클릭:
   - Name: `HF_TOKEN`
   - Value: Hugging Face Access Token (`Make calls to Inference Providers` 권한 체크)
3. Space의 `README.md` 맨 위에 아래 YAML 헤더를 넣고 코드를 Push:
   ```yaml
   ---
   title: BandOn Demo
   emoji: 🎓
   colorFrom: blue
   colorTo: indigo
   sdk: docker
   app_port: 7860
   ---
   ```
   배포가 완료되면 `https://<허깅페이스아이디>-bandon.hf.space` 에서 **실시간 AI 채점 + MCP (`POST /mcp`)** 까지 바로 사용할 수 있습니다.

