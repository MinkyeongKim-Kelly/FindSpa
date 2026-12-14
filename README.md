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

## 관리자 웹 실행하기 (PC 브라우저)

```
cd C:\FandSpa
npm run admin
```
브라우저에서 http://localhost:3001 을 엽니다. 끝낼 때는 터미널에서 `Ctrl + C`.

- **Supabase 키가 없으면 샘플 모드**: 로그인 없이 샘플 30곳으로 화면을 써 볼 수 있습니다. 고친 내용은 그 브라우저에만 저장되고 앱에는 반영되지 않습니다.
- **키를 넣으면 실제 DB 모드**: `apps/admin/.env.example` 안내대로 `.env.local` 을 만들면 됩니다. 자세한 순서는 [키 발급 가이드](docs/키-발급-가이드.md) 1장 7번, 3장 7번.
- **인터넷에 올리기 (다른 PC·휴대폰에서 쓰기)**: [관리자 웹 배포 가이드](docs/관리자-웹-배포.md) (Vercel, 무료)
- 할 수 있는 일: 시설 등록·수정·삭제, 검수 상태(초안 → 검수 완료 → 노출)·휴업·폐업 처리, 사진 올리기, 주소로 좌표 찾기, CSV 대량 등록, 정보 수정 제보 처리, 공지, 1:1 문의 답변

## 자주 쓰는 명령 (C:\FandSpa 에서)

| 명령 | 하는 일 |
| --- | --- |
| `npm run mobile` | 앱 개발 서버 켜기 |
| `npm run admin` | 관리자 웹 켜기 (http://localhost:3001) |
| `npm test` | 영업 상태·필터·검색 자동 테스트 |
| `npm run seed:sql` | `data/sample-facilities.json` → `supabase/002_seed_sample.sql` 다시 만들기 |
| `npm run stations:sql` | `data/raw` 의 공공데이터 역 CSV → `supabase/004_stations.sql` (수도권 역만) |
| `npm run db:check` | DB SQL 파일 오류 확인 (Supabase 없이 PC에서) |
| `npm run typecheck` | 타입 검사 (앱·관리자 웹·공통 로직) |
| `npm run lint` | 코드 규칙 검사 (앱·관리자 웹) |

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `apps/mobile` | 사용자 앱 (Expo) |
| `apps/admin` | 관리자 웹 (Next.js) |
| `packages/shared` | 앱·관리자 웹이 함께 쓰는 로직 (영업 상태, 필터, 검색) |
| `data` | 샘플 시설 30곳, 샘플 역 목록 |
| `supabase` | DB 스키마와 샘플 데이터 SQL |
| `docs` | 기능정의서, 키 발급 가이드, 관리자 웹 배포 가이드, 개인정보처리방침 초안 |

## 자동 검사 (CI)

GitHub에 코드를 올리면 `.github/workflows/ci.yml` 이 테스트·타입 검사·린트·관리자 웹 빌드·DB SQL 검사를 자동으로 돌립니다.
PR 화면에 초록 체크(✔)가 뜨면 통과, 빨간 X가 뜨면 고칠 곳이 있다는 뜻입니다.
