# TOEFL 계정과 요금제

## 지금 동작하는 부분
- **게스트**: 로그인 없이 시험·학습·템플릿·내 기록을 그대로 사용합니다. 계정 연결이 없는 배포에서는 Google/이메일을 미설정으로 표시하고 JSON 백업은 그대로 사용할 수 있습니다.
- **계정 연결**: Google OAuth 또는 이메일/비밀번호. 이메일 가입 응답에 사용자 ID가 있어도 세션이 없으면 계정 로그인으로 표시하지 않습니다. Google을 이미 로그인한 계정에 연결하려면, 배포에서 수동 인증 수단 연결이 활성화되어 있어야 합니다.
- **기록 동기화**: 로그인 자체로 브라우저에 있던 기록을 전송하지 않습니다. 계정 모달에서 사용자 확인 후 현재 브라우저 기록과 계정 기록을 합칩니다. 원본 녹음 파일은 동기화하지 않습니다. 전송·저장이 실패하면 로컬 기록은 유지됩니다. 로그아웃은 현재 브라우저에서만 처리되며 기록을 지우지 않습니다. 공용 브라우저에서는 개인정보가 남지 않도록 JSON으로 먼저 백업한 뒤 앱의 로컬 데이터 초기화를 사용하세요.
- **Free**: 시험·과제 기준·강약점·템플릿, 1일 복습 일정 `.ics`, 최근 7일 학습 요약 CSV.
- **Pro**: 활성 서버 권한이 확인되면 7일 일정 내보내기와 계정에 7일 일정 저장, 최근 90일 학습 요약 CSV를 제공합니다. 무료 미리보기는 전체 7일 구성을 보이지만 권한을 바꾸거나 계정에 쓰지 않습니다. 실제 가격·결제·자동 갱신은 연결하지 않았습니다.
- **심층 AI**는 이 권한과 독립적이며 별도 모델 배포가 필요합니다. 요금제 권한이 AI 서비스의 가용성/품질을 보장하지 않습니다.

## 14일 코칭 제안 (판매 미연결)
요금제 화면과 계정 모달에 14일 29,000원 제안을 표시합니다. 심층 첨삭 10회, 중간·최종 점검 2회는 검증할 상품 구성입니다. 현재 Pro 기능과 별개이며 구매·갱신·사용량 차감은 구현하지 않았습니다. 기존 PASS_PLANS는 TOEFL 가격 화면에 사용하지 않습니다.

## 배포 설정 (실계정·실결제 없음)
1. Supabase SQL Editor에서 `supabase/schema.sql`을 적용하고, 구독 권한이 필요한 환경에만 `supabase/bandon_pro.sql`을 추가합니다.
2. `VITE_SUPABASE_URL` 및 `VITE_SUPABASE_ANON_KEY`(publishable/anon key)를 설정합니다. 비밀 service-role 키나 브라우저에 공개하면 안 되는 키는 `VITE_` 환경 변수에 넣지 않습니다.
3. Auth → Providers에서 Google과 Email 설정을 확인합니다. [Google OAuth 설정](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)과 [이메일 인증/SMTP](https://supabase.com/docs/guides/auth/passwords)를 따릅니다. 로그인 직전에 열린 BandOn URL의 origin·pathname이 PKCE 콜백이므로 정확한 배포/테스트 URL을 허용합니다. 서로 다른 메서드를 한 계정으로 직접 연동하려면 [수동 연결 옵션](https://supabase.com/docs/guides/auth/auth-identity-linking)을 켜야 합니다.
4. 테스트 배포의 운영자는 테스트 계정에만 만료 시간이 있는 `bandon_plan_grants` 레코드를 줄 수 있습니다. 레코드가 없거나 만료되면 Free입니다. 브라우저는 이 레코드를 바꿀 수 없고, 활성 Pro만 DB에 일정을 추가/수정할 수 있습니다. 브라우저 자체에 있는 기록은 기기 소유자가 이미 접근할 수 있어 로컬 파일 내보내기 선택지는 서비스 편의 기능이지 데이터 접근 보안 경계가 아닙니다.
5. `node --import tsx scripts/verify-toefl-account.ts`로 일정/CSV/중복 없는 병합을 확인할 수 있습니다. `supabase/tests/bandon_pro_checks.sql`은 격리된 개발 DB에서만 합성 QA 계정으로 실행합니다.
