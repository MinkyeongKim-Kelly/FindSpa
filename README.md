# Fand Spa

찜질방·스파·온천·목욕탕 탐색 앱. 계획과 진행 상황은 [PLAN.md](PLAN.md)를 보세요.

## 휴대폰에서 앱 실행하기 (지금은 샘플 데이터로 동작)

1. 휴대폰에 **Expo Go** 앱 설치 (앱스토어 / 플레이스토어에서 "Expo Go" 검색)
2. PC와 휴대폰을 **같은 와이파이**에 연결
3. PC 터미널에서 실행:
   ```
   cd C:\FandSpa
   npm run mobile
   ```
4. 화면에 QR 코드가 나오면
   - iPhone: 기본 카메라 앱으로 QR 촬영
   - Android: Expo Go 앱의 "Scan QR code"로 촬영
5. 끝낼 때는 터미널에서 `Ctrl + C`

> 연결이 안 되면 (회사 와이파이 등): `cd apps\mobile` 후 `npx expo start --tunnel`
> Windows 방화벽 허용 창이 뜨면 "허용"을 누르세요.

## 자주 쓰는 명령 (C:\FandSpa 에서)

| 명령 | 하는 일 |
| --- | --- |
| `npm run mobile` | 앱 개발 서버 켜기 |
| `npm test` | 영업 상태·필터·검색 자동 테스트 |
| `npm run seed:sql` | `data/sample-facilities.json` → `supabase/002_seed_sample.sql` 다시 만들기 |
| `npm run db:check` | DB SQL 파일 오류 확인 (Supabase 없이 PC에서) |
| `npm run typecheck` | 타입 검사 (앱·공통 로직) |
| `npm run lint` | 앱 코드 규칙 검사 |

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `apps/mobile` | 사용자 앱 (Expo) |
| `packages/shared` | 앱·관리자 웹이 함께 쓰는 로직 (영업 상태, 필터, 검색) |
| `data` | 샘플 시설 30곳, 샘플 역 목록 |
| `supabase` | DB 스키마와 샘플 데이터 SQL |
| `docs` | 기능정의서, 키 발급 가이드 |

## 자동 검사 (CI)

GitHub에 코드를 올리면 `.github/workflows/ci.yml` 이 테스트·타입 검사·린트·DB SQL 검사를 자동으로 돌립니다.
PR 화면에 초록 체크(✔)가 뜨면 통과, 빨간 X가 뜨면 고칠 곳이 있다는 뜻입니다.
