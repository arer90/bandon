# BandOn 다학제(Interdisciplinary) & AI·에이전트 1:1 개인화 아키텍처

BandOn은 단순 문제은행이나 일회성 챗봇이 아니라, **4개 학문 영역(심리측정학 · 인지과학 · 코퍼스 언어학 · 멀티 에이전트 AI 시스템)**의 원리가 하나의 **닫힌 개인화 루프(Closed Personalization Loop)**로 맞물려 작동하도록 설계되었습니다.

---

## 1. 4대 다학제 융합 설계

### ① 교육측정·심리측정학 (Psychometrics & Educational Measurement)
- **2PL-IRT 적응형 능력 추정 (`src/engines/irtAdaptive.ts`)**: 문항 난이도($b$)와 변별도($a$)를 기반으로 학습자의 실시간 능력치($\theta$)와 표준오차(SEM)를 추정해 피셔 정보량(Fisher Information)이 가장 높은 다음 문항을 선별합니다.
- **과제별 공식 루브릭 매핑 (`src/data/toeflRubric.ts`, `src/data/otherExamCriteria.ts`, `src/data/rubricEvaluation.ts`)**:
  - **TOEFL iBT (2026 개편)**: 12개 세부 과제의 공개 평가 기준을 `+` 강점 / `−` 보완 / 판단 보류로 분리하고, 원문 인용(`quote`)이 실제 답안과 일치할 때만 심층 AI 평가를 채택합니다.
  - **IELTS / Shortened GRE**: Task Response · Coherence · Lexical Resource · Grammatical Range 및 GRE Verbal 극성 / Quant 반례 / AWA 반론 루브릭으로 진단합니다.
- **타임드 병목(Pacing Bottleneck) 정밀 포착 (`src/engines/skillTechTree.ts`)**: 정답 여부뿐 아니라 문항별 기준 풀이 시간 대비 지연(`elapsedSec > paceLimitSec × 1.1`)을 계측해 대시보드 컴퓨터 스킬 테크트리에 `PASS / DELAY` 및 `%`와 함께 표시합니다.
- **Blind-Solve 교차 검증 (`server/index.ts`, `server/toeflCoach.ts`)**: AI가 생성한 객관식 문항과 주제 적합도(`fit`) 판정을 독립 검증 모델이 블라인드로 재풀이·교차 확인하여 모호하거나 근거 없는 문항/판정을 걸러냅니다.

### ② 인지과학·기억심리학 (Cognitive Science & Memory)
- **FSRS 간격 반복 기억 모델 (`src/engines/hermesAgent.ts`, `WeaknessPrescriptionView.tsx`)**: 어휘별 기억 안정성(`stabilityDays`)과 체감 난이도(`difficulty`)를 추적하여 **약점 우선(Adaptive) · 미학습 우선 · 완전 랜덤** 모드로 인출 연습을 스케줄링합니다.
- **무힌트 전이 검증 (`src/engines/toeflPersonal.ts` `checkTransfer` · `pickTransferPrompt`)**: 한 번 교정받은 표현을 외우는 데 그치지 않고, **전혀 다른 주제의 새 문항(`retest`)에서 힌트 없이 스스로 재사용해 오류를 반복하지 않았는지(`pass` / `repeat` / `not-observed`)** 인출 전이(Transfer of Learning)를 검증합니다.
- **Hermes 자기진화 스킬 증류 & 교차시험 승계 (`syncAttemptsIntoHermes`, `transferHermesStateToGRE`)**:
  - 학습자가 취약 유형에서 목표 연속 정답(`masteryStreakTarget`)을 시간 내에 달성하면, Hermes 메모리가 자동으로 개인 맞춤 공략 스킬(`HermesSkill`)을 증류해 보관합니다.
  - **TOEFL / IELTS → GRE 상태 DB 자동 승계**: 어학 시험에서 쌓은 FSRS 어휘 안정성과 개인 만능 예시 뱅크가 GRE 전환 시 GRE Verbal 어휘 극성 훈련 및 AWA Issue 반론 자산으로 자동 승계됩니다.

### ③ 코퍼스 언어학·담화분석 (Corpus Linguistics & Discourse Analysis)
- **단어 단위 LCS 인라인 첨삭 & 문법 오류 자동 수집 (`WritingDiffView.tsx`, `grammarMistakeLog.ts`, `ToeflStudio.tsx`)**:
  - Writing 에세이와 Speaking 발화 전사본에서 발생한 실제 문법·관사·수일치·연어(Collocation) 오류를 자동 추출해 **핵심 문법 10종 드릴** 및 **스킬 테크트리 `Grammar` 브랜치(`DELAY`)**에 즉시 반영합니다.
- **학습자 고유 표현 기반 템플릿 진화 (`UniversalCoach.tsx`, `recurringHabitExtractor.ts`)**:
  - 암기 티가 나는 외부 상투구(Jev `noul` 탐지) 대신, 학습자가 실제 답안에서 자주 쓰는 자연스러운 연결어(`observed connectors`)를 추출하고 문법 약점만 교정해 `[슬롯]` 형태의 개인화 템플릿으로 진화시킵니다.
- **C1/C2 학술 어휘 업그레이드 & 다학제 지문 구성**:
  - 학습자가 반복 과다 사용하는 기초 어휘(`important`, `good`, `many`, `problem` 등)를 탐지해 문맥에 맞는 C1/C2 학술 대체어를 추천하며, 생태학·기후도시정책·인지심리·경제사·고고학·우주과학 등 다학제 학술 도메인을 균형 있게 다룹니다.

### ④ 멀티 에이전트 AI & 보안 가드레일 (Multi-Agent AI & Guardrails)
- **AI Gateway (`src/engines/aiGateway.ts`, `server/gateway.ts`)**: 모든 실시간 AI 호출 앞단에서 PII 개인정보 마스킹, 프롬프트 인젝션 방어, 저작권 라이선스 화이트리스트(CC0 / CC BY / Public Domain / 자체 제작), 레이트 리밋을 강제합니다.
- **멀티 프로바이더 하이브리드 라우팅 (`server/llmClient.ts`, `server/toeflCoach.ts`, `server/agentApi.ts`)**:
  1. 로컬 구독 CLI 브리지 (`claude`, `codex`, `gemini` — 로컬 실행 전용)
  2. 사용자 임시 BYOK API 키 (`OpenAI · Anthropic · Gemini · DeepSeek · Groq` — 브라우저 RAM 전용, 서버 무저장)
  3. 로컬 오픈웨이트 Ollama (`qwen3`, `gpt-oss`)
  4. 클라우드 무료 고속 추론 (`Groq 20B 빠른 AI / 120B 심층 AI` + 결정론적 규칙 폴백)
- **실시간 1:1 AI 튜터 & D-Day 플래너 에이전트 (`FloatingTutorWidget.tsx`, `server/agentApi.ts`, `/mcp`)**:
  - 학습자의 실시간 `learnerContext`(`DELAY` 노드, 시간 초과 병목, 반복 문법 실수, FSRS 취약 어휘, Hermes 증류 스킬)와 Jev System One 검색 자산을 결합해 1:1 맞춤 학습 코칭과 `.ics` D-Day 캘린더를 제공합니다.
  - 실전 시험/모의고사 진행 중에는 플로팅 AI 튜터·힌트·템플릿이 자동으로 완전히 차단되어 실제 시험과 동일한 평가 무결성을 유지합니다.

---

## 2. 닫힌 개인화 데이터 흐름도 (End-to-End Loop)

```text
[실전 풀이 / 모의고사 / 음성 녹음(사전 동의)]
        │
        ▼
[다학제 정밀 진단]
 ├─ 심리측정: 루브릭(+/−/보류) + IRT θ + 시간 병목(elapsed vs paceLimit)
 ├─ 코퍼스 언어학: Writing/Speaking 문법·표현 오류 자동 포착 → GrammarMistakeLog
 └─ 인지 기억: FSRS 어휘 안정성 갱신 + Hermes WeaknessNode 연속 스트릭 추적
        │
        ▼
[대시보드 컴퓨터 스킬 테크트리 & 플로팅 AI 튜터]
 ├─ Grammar · RC · LC · WR · SP 각 노드를 PASS / DELAY + % + 막힘 원인으로 시각화
 ├─ AI 튜터 에이전트가 실시간 learnerContext 기반으로 최우선 돌파 순서 코칭
 └─ 학습자 고유 연결어 기반 1:1 개인 템플릿 생성 (UniversalCoach)
        │
        ▼
[무힌트 전이 검증 & 교차시험 확장]
 ├─ 새 주제 무힌트 재시험(Retest) 통과 시 → Hermes 개인 스킬 자동 증류(PASS 승격)
 ├─ TOEFL / IELTS 완료 후 GRE 전환 시 → FSRS 어휘·만능 예시 DB 자동 승계
 └─ 로컬 JSON 백업(v4) & 선택적 Supabase 계정 병합으로 모든 개인화 자산 무손실 보존
```
