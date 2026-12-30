# SunDeok

둘이서만 쓰는 커플 기록 앱입니다. 갤럭시와 아이폰의 홈 화면에 설치하는 웹앱(PWA)입니다.

## 내 PC에서 실행

```powershell
npm install
npm run dev
```

`.env.local`이 없으면 체험 모드로 실행되고, 기록은 그 기기에만 저장됩니다.

## 두 폰을 연결하기 (처음 한 번)

1. [Supabase](https://supabase.com)에서 프로젝트를 만듭니다. 지역은 Seoul을 고릅니다.
2. SQL Editor에서 `supabase/schema.sql` 내용을 실행합니다.
3. Authentication > Users에서 두 사람 계정을 만듭니다. Auto Confirm User를 켭니다.
4. Authentication 설정에서 새 사용자 가입(Allow new users to sign up)을 끕니다.
5. `supabase/members.sql`의 이메일 두 개를 바꿔 SQL Editor에서 실행합니다. 바꾼 파일은 커밋하지 마세요.
6. `.env.example`을 `.env.local`로 복사하고 프로젝트 URL과 publishable key를 넣습니다. secret / service_role 키는 절대 넣지 않습니다.

## Vercel 배포

1. Vercel에서 이 GitHub 저장소를 Import합니다.
2. Environment Variables에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`를 넣고 배포합니다.
3. 이후 `main`에 푸시할 때마다 자동으로 배포됩니다.
4. 저장소를 연결한 직후 배포 목록이 비어 있으면 `main`에 새 커밋을 푸시해야 첫 배포가 시작됩니다.
5. 환경 변수를 바꾼 뒤에는 Redeploy를 해야 반영됩니다.

## 푸시 알림 (처음 한 번)

1. Supabase SQL Editor에서 `supabase/schema.sql`을 다시 실행합니다. 기존 기록은 그대로 남습니다.
2. `npm run vapid`를 실행하면 `.env.local`에 알림 열쇠 두 개가 생깁니다. 이미 있으면 바뀌지 않습니다.
3. Vercel의 Environment Variables에 `VITE_VAPID_PUBLIC_KEY`와 `VAPID_PRIVATE_KEY`를 똑같이 넣고 Redeploy합니다. `VAPID_PRIVATE_KEY`는 비밀이니 커밋하거나 채팅으로 보내지 않습니다.
4. 두 폰에서 각각 설정 > 알림을 켜고 시험 알림을 보냅니다. 아이폰은 홈 화면에 추가한 앱에서만 켤 수 있습니다.

알림은 `api/notify.js`(Vercel 함수)가 보냅니다.

## 폰에 설치

- 갤럭시: Chrome에서 주소 열기 > 메뉴 > 홈 화면에 추가
- 아이폰: Safari에서 주소 열기 > 공유 > 홈 화면에 추가

## main에서 번갈아 작업하기

시작할 때 `git pull --rebase`, 끝나면 `npm run build` 확인 후 커밋하고 `git push`. 상대가 푸시하기 전에는 같은 파일을 동시에 고치지 않습니다.

## 테스트

- `npm test`: 날짜 계산
- `node tests/security.mjs`: 등록된 두 사람만 접근할 수 있는지
- `npm run test:build` 후 `npx vite preview --outDir node_modules/.e2e --port 4173`을 켜고 `node tests/e2e.mjs`: 갤럭시(Chromium), 아이폰(WebKit) 크기의 전체 흐름. 실제 기록에 닿지 않는 체험 모드 빌드를 씁니다.

## 코드 위치

- 입력 항목: `src/schema.ts`, `src/types.ts`
- 화면: `src/features/`
- 색과 모양: `src/styles.css`
- 저장과 동기화: `src/backend.ts`, `src/store.tsx`
- 공휴일: `src/holidays.ts`. 임시공휴일과 선거일은 발표되면 `EXTRA`에 한 줄 더합니다.
- 레트로 웹 테마: `src/retro.css`, 도트 그림은 `scripts/retro.mjs`를 고친 뒤 `npm run retro`
- 색종이 테마: `src/collage.css`, 종이 그림은 `scripts/collage.mjs`를 고친 뒤 `npm run collage`
