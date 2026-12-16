# BandOn 평가 중심 개편 작업본

공개 배포본과 분리된 작업본입니다. 오프라인 HTML은 별도 설치 없이, 소스는 기존 BandOn 프로젝트로 실행할 수 있습니다.

## 바로 보는 순서

1. 받은 HTML을 내려받아 Chrome에서 열고 **TOEFL iBT (2026 개편) → 개인 보드로 바로 들어가기**.
2. **답안 평가 예시 보기**: + 잘한 점, − 보완할 점, 판단 보류가 원답안·교정·다음 훈련과 나옵니다. 이 예시는 기록에 저장되지 않습니다.
3. **모의고사 → A/B 선택**: 각각 따로 쓴 120문항입니다. Reading 빈칸은 지문에서 한 묶음으로 입력합니다. Listening/Speaking 음원은 직접 재생할 수 있고 재생 실패는 오답이 되지 않습니다.
4. **실전 학습 → WR → Write an Email** 또는 **SP → Take an Interview**: 제출 → 기준과 근거 확인 → 내 표현으로 맞춤 설계 → 표현 선택 → 기본형 또는 동의 기반 AI 초안 편집 → 내 답안 구조 저장 → 새 주제 무힌트 재시험. Speaking 녹음은 우선 기기 안에 두고, 평가에 쓸 전사는 직접 입력·확인할 수 있습니다.

## 요청 반영표

| 요청 | 작업본에서 달라진 점 | 범위·한계 |
|---|---|---|
| 읽기 쉬운 디자인 | 파트 카드, 과제 선택, 공식 기준, 내 근거, 다음 행동을 분리했습니다. 실전 시험 중에는 코치 UI를 숨깁니다. | 데스크톱·모바일 브라우저 점검. |
| 시험별 평가 기준 | TOEFL 12개 과제와 서술형 4개 과제의 0–5 기준. IELTS Academic·GRE도 별도 공식 기준 안내. | TOEFL 공식 리포트 1–6과 과제 루브릭 0–5를 구분. 공식 밴드로 환산하지 않음. |
| 어디를 잘하고 못하는지 | +/−/보류, 내 답 인용, 정답·수정, 다음 훈련. 대시보드에서는 동일 모드 최초 답안을 비교하고 최근 결과를 다시 열 수 있음. | 관찰되지 않은 것은 감점하지 않음. IELTS·GRE는 근거가 확인되는 객관식만 +/−로 정리하고 서술형은 공식 안내. |
| 실전 / 코치 선택 | 힌트 없는 제한시간 실전과 재생·교정을 보는 코치 모드. 성적 집계 분리. | ETS 실제 적응형 라우팅이나 공식 점수 등화는 복제하지 않음. |
| 문항 수와 실제 형태 | TOEFL A/B 각각 RC 50, LC 47, WR 12, SP 11. B와 별개 유형 연습 33문항과 새 서술·구술 연습 64문항, 재시험 총 25문항. 새 인터뷰는 텍스트 질문입니다. Reading 빈칸은 한 지문에서 묶음 응답. | A와 B는 독립 고정형. IELTS·GRE 기존 모의는 짧은 체험으로 표기. |
| LC 음원 | 정규 모의·연습·재시험을 포함한 MP3 91개. 재생과 오류 상태, 오답 제외. | 직접 제작한 합성 음원. 공식 기출 음원·난이도 보정이 아님. |
| 약점처방과 전략 | 자주 틀린 표현과 맞힌 표현, 정확한 인용과 훈련. 새 과제에서 교정 표현을 써야 독립 재시험의 근거가 됨. | 한두 번의 시도·표현 없음·거의 같은 답 복사는 반복 성공으로 보지 않음. |
| 내 템플릿 | 독립 메뉴. Email/Discussion/Interview별 구조, 선호 표현·문법·경험, 수정·추천 표현·무힌트 재시험 연결. | Listen and Repeat는 템플릿보다 전사와 원문 비교. 높은 점수를 보장하지 않음. |
| 심층 AI | 제출 후 별도 탭. 요청 시 텍스트만 전송하며 원문 인용과 기준 ID가 확인된 +/−만 표시. | 서버와 지원 모델 연결 필요. 계약 테스트에서는 모의 모델 사용. |
| SP 녹음·전사 | 로컬 녹음/재생·신호 관찰. 전사는 동의 후 외부 요청 또는 직접 입력/확인. | 음성 자동 업로드·고정 6.5 제거. 전사만으로 발음·억양 점수를 만들지 않음. |
| 내 평균 / 사용자 평균 | 내 문항 정답률과 코치 평균 구분. A형 정답 수만 사용자 동의로 계정별 선택 집계. | Supabase 별도 설치. 집계 30명 미만은 미표시. |
| 로그인·게스트 기록 | Google·이메일 로그인 옵션. 로그인과 게스트 기록 병합 동의는 별도. | 모의 인증으로 검증. 운영 OAuth 계정 미연결. |
| Free·Pro | 독립 비교판·미리보기, 5종 기간별 가격안. Free는 1일 캘린더와 7일 CSV, 인증 Pro는 7일 계획 계정 저장과 90일 CSV. | Pro DB 권한 검사. 체험 UI로 구독 상태가 바뀌지 않음. 결제 미연결. |

## 출처 및 실행

- ETS: [2026 시험 사양](https://www.kr.ets.org/pdfs/toefl/toefl-ibt-test-specifications-2026.pdf), [과제별 채점표](https://www.ets.org/pdfs/toefl/toefl-ibt-test-at-a-glance.pdf), [공식 점수 설명](https://www.ets.org/toefl/test-takers/ibt/scores/understand-scores.html). IELTS·GRE 공식 출처는 해당 화면의 링크로 제공합니다.
- 소스 ZIP: 압축을 풀고 Node 20 이상에서 npm ci, npm run dev:full을 실행. http://localhost:5173 접속.
- Supabase 로그인/Pro: docs/TOEFL_ACCOUNTS_AND_PLANS.md 참조. 선택적 평균 집계: supabase/toefl_benchmark.sql. 심층 AI: 기존 Ollama/지원 외부 모델 설정.
- 검사: npm run build, scripts/verify-toefl-rubric.ts, scripts/verify-toefl-form-b.ts, scripts/verify-toefl-personal.ts, scripts/verify-deep-review.ts. TS 스크립트는 node --import tsx로 실행. 마지막 API 테스트에는 BANDON_NO_LISTEN=1 필요.
- 브라우저: Python Playwright 및 Chromium 설치 후 BANDON_CHROMIUM, BANDON_TEST_URL 선택 설정 후 python3 scripts/verify-studio-v3-browser.py.
- MP3 재생성: Flite 포함 FFmpeg에서 node --import tsx scripts/render-toefl-audio.ts.
- 단일 HTML: npx vite build --config vite.offline.config.ts 후 node scripts/package-toefl-preview.mjs BandOn_preview.html.

**운영 상태:** 이 문서는 로컬 작업본을 설명합니다. 운영 OAuth·AI·결제와 공개 데모의 상태는 배포 환경에서 별도로 확인하세요.
