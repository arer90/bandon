# BandOn Demo · 1:1 시험 준비 코치

BandOn은 독학 수험생이 **무엇을 잘했고 어디서 막혔는지**, 다음 답안에서 **그 약점을 고쳤는지** 확인하는 AX School 프로젝트입니다.

- 기존 공개 데모: [bandon-ten.vercel.app](https://bandon-ten.vercel.app/) · MCP 경로: `/mcp`
- 기획: [한국어 Gist](https://gist.github.com/arer90/cc73b36f727b339eaafb23c94d458753) · [English Gist](https://gist.github.com/arer90/7b7f7d956802262027c6d50b63f3b549)
- 이 문서는 **현재 체크아웃의 코드**를 설명합니다. 공개 데모가 같은 버전인지 별도로 확인하세요.

## 바로 실행

Node.js 24와 npm을 권장합니다. 저장소에서:

```bash
npm ci
npm run dev
```

`http://localhost:5173`에서 **TOEFL iBT → 개인 보드로 바로 들어가기**를 선택합니다. **답안 평가 예시 보기**에서 ＋/− 근거를 볼 수 있습니다. **모의고사**에서는 A/B와 실전/코치 모드를, **요금제**에서는 Free/Pro 비교와 14일 코칭 가격안을 확인할 수 있습니다. 기본 학습에는 키·로그인·결제가 필요 없습니다.

API/MCP까지 실행하려면 `npm run dev:full`을 사용합니다(Vite 5173, Express 8787). 환경 변수는 [.env.example](.env.example)을 참고하고 실제 키는 커밋하지 마세요. 단일 파일 브라우저 체험과 음원 재생성 방법은 [TOEFL 실습 안내](docs/TOEFL_STUDIO_KO.md)에 있습니다.

## 구현 및 제한

| 기능 | 이 체크아웃에서 확인할 수 있는 것 |
| --- | --- |
| TOEFL 대시보드·평가 | 12개 과제 기준 안내, ＋ 잘한 점/− 보완점/판단 보류, 근거와 다음 훈련. 서술형 과제 기준과 ETS 공식 성적은 서로 다릅니다. |
| TOEFL 고정형 모의·코치 모드 | 별도 작성한 120문항 A/B 두 세트, 91개 자체 합성 MP3. 고정형 연습이며 ETS 공식 기출·공식 점수·적응형 등화를 제공하지 않습니다. |
| 개인화 | 최근 답안의 표현 선택, 기기 내 초안과 동의 기반 AI 템플릿, 새 문제 무힌트 재검, 반복 오류와 근거 표시. |
| 녹음·심층 AI | TOEFL 새 화면의 녹음은 기본적으로 기기 안에서 재생합니다. 외부 전사·심층 AI는 별도 사용자 선택과 운영 모델이 필요합니다. 전사만으로 발음을 채점하지 않습니다. |
| IELTS·GRE | 공식 평가 기준 참고 자료와 짧은 기존 연습을 제공합니다. 새 풀 모의나 공식 점수는 제공하지 않습니다. 기존 Writing AI 도구는 배포의 설정에 따라 외부 모델을 사용할 수 있으며, 새 TOEFL 평가기와 별도입니다. |
| 계정·사용자 비교 | Supabase를 설정해야 로그인·계정 저장을 사용할 수 있습니다. 로그인 후 기존 게스트 기록 병합은 선택입니다. 사용자 비교는 옵트인 A형 집계가 30명 이상이어야 표시되며, ETS 기준 집단이 아닙니다. |
| 요금제 | Free/Pro 기능 비교와 14일 29,000원 코칭 제안. 활성 테스트 Pro 권한은 서버가 확인합니다. 기간별 상품 구매·자동 갱신·기능 해금은 구현하지 않았습니다. |

[브라우저 점검과 제품 개선안](docs/BANDON_PRODUCT_REVIEW_KO.md) · [계정·요금제 설정](docs/TOEFL_ACCOUNTS_AND_PLANS.md) · [14일 상용 파일럿 가설](docs/BANDON_COMMERCIAL_PILOT_KO.md)

## 검증

```bash
npm run build
node --import tsx server/verify-engines.ts
BANDON_NO_LISTEN=1 node --import tsx server/verify-http.ts
for suite in studio form-b rubric account personal speech-evidence; do
  node --import tsx "scripts/verify-toefl-${suite}.ts"
done
node --import tsx scripts/verify-other-exam-criteria.ts
BANDON_NO_LISTEN=1 node --import tsx scripts/verify-deep-review.ts
```

브라우저 테스트는 [TOEFL 실습 안내](docs/TOEFL_STUDIO_KO.md)를 참고하세요. 모의 OAuth/AI 테스트 통과는 운영 서비스 연결 또는 배포 성공을 뜻하지 않습니다.

## 배포 검토

- Vercel: `vercel.json`의 `npm run build`, `dist`, 번들된 `api/index.mjs`를 사용합니다. Render는 `Dockerfile`을 기준으로 검토합니다. 공개 서비스에 관한 로딩 시간이나 비용을 보장하지 않습니다.
- 우선 별도 환경에서 게스트 모드와 LC 재생을 확인한 뒤, 필요한 경우 테스트 Supabase의 인증·계정 병합·만료된 Pro·집계 비공개 상태를 확인합니다. 운영 DB에는 테스트용 SQL·샘플 계정을 적용하지 않습니다.
- 모의 모델에서 검증한 심층 AI를 운영에서 켜기 전, 테스트 환경에서 응답 근거 검증·거부·음성 전송 동의를 재확인합니다. 동작 전후 개인정보 정책과 라이선스 검토가 필요합니다.
- 이 변경에는 결제 또는 판매 활성화가 포함되지 않습니다.
