# 해돋이 소원, 밤하늘 소원

로그인 없이 모두가 하나의 3D 밤하늘에 2027년 소원을 별로 남기는 웹앱입니다. 소원 하나가 별 하나이고, 2027년 1월 1일 0시(한국 시각)에 폭죽이 터지고 해가 뜹니다. 그 뒤에도 해돋이 하늘에서 계속 소원을 남길 수 있습니다. 다른 사람의 별에는 반짝을 한 번 보낼 수 있고, 해돋이 뒤에는 별마다 새해 키워드 카드가 열립니다. 지금 같은 하늘을 보는 사람 수도 함께 보여 줍니다. 첫 화면에서는 최근 별 안내가 잠시 보이고, 닉네임을 켜서 하늘과 함께 볼 수 있습니다. 소원을 남길 때 3D 프로필을 고르고, 남긴 뒤에는 내 소원 이미지로 공유할 수 있습니다.

Next.js 16, React 19, TypeScript, Tailwind CSS v4, React Three Fiber, Supabase를 씁니다.

## 실행 방법

Node.js 22.18 이상과 pnpm이 필요합니다.

1. `pnpm install`
2. 아래 순서로 Supabase를 준비합니다.
3. `.env.example`을 `.env.local`로 복사하고 값을 채웁니다.
4. `pnpm dev`를 실행하고 http://localhost:3000 을 엽니다. 관리자 화면은 `/admin`입니다.
5. 홈 화면 추가는 안드로이드에서 버튼으로 바로 설치하고, 아이폰에서는 안내를 보여 줍니다.

### Supabase 준비

1. Supabase에서 이 앱 전용 새 프로젝트를 만듭니다. 다른 앱의 프로젝트는 쓰지 않습니다.
2. SQL Editor에 `supabase/schema.sql` 전체를 붙여 넣고 한 번 실행합니다. 테이블, 수정 트리거, 읽기 권한, 실시간 등록이 순서대로 만들어지고, 다시 실행해도 데이터가 지워지지 않습니다.
3. 이미 `wishes`만 만들어 둔 프로젝트라면 파일 맨 아래의 반짝 보내기 SQL, 프로필 SQL, 닉네임 길이 SQL을 새 코드 배포 전에 실행합니다. `wish_sparkles` 테이블, `sparkle_count` 열, `profile` 열이 보이는지 확인합니다.
4. Table Editor에 `wishes` 테이블이 보이는지 확인합니다.
5. 프로젝트 설정의 API 화면에서 주소, 공개 키, 비밀 키를 확인합니다.

### 환경 변수

| 이름 | 필요 | 쓰는 곳 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 필수 | 브라우저, 서버 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` 또는 `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 하나만 필수 | 브라우저 |
| `SUPABASE_SECRET_KEY` 또는 `SUPABASE_SERVICE_ROLE_KEY` | 하나만 필수 | 서버 전용 |
| `ADMIN_PASSWORD` | 관리자 화면에 필요 | 서버 전용 |
| `NEXT_PUBLIC_SITE_URL` | 선택 | 공유 주소, OG 이미지 주소 |

`.env.local`은 Git에 올라가지 않습니다. 실제 값은 코드, 문서, 대화에 적지 않습니다.

## 테스트 방법

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

### 0시 장면 미리 보기

개발 환경과 Vercel Preview에서만 동작하고 운영 환경의 공개 주소에서는 무시합니다. 1월 1일 이후에는 하늘 아래 버튼으로 밤, 카운트다운, 폭죽, 해돋이, 낮을 다시 볼 수 있습니다. 관리자로 들어간 뒤에는 `/admin`에서도 같은 장면을 반복해서 볼 수 있습니다.

| 주소 | 확인하는 것 |
| --- | --- |
| `/?testReset=1&testTime=2026-12-31T23:59:45%2B09:00` | 마지막 10초부터 전체 연출 |
| `/?testReset=1&testTime=2027-01-01T09:00:00%2B09:00` | 0시 이후 첫 방문자의 짧은 연출 |
| `/?testTime=2027-01-01T09:00:00%2B09:00` | 이미 본 사람의 해돋이 하늘 |

- 지정한 시각부터 시간이 흐르고 화면 아래에 "테스트 시각" 표시가 나옵니다.
- 시간대가 있는 ISO 문자열만 받습니다. `+`는 주소에서 `%2B`로 적습니다.
- 테스트 재생 기록은 실제 기록과 따로 저장하고 `testReset=1`로 지웁니다.

### 별이 많을 때 확인

`/?fake=1000`은 가상 별 1,000개를 보여 줍니다. `pnpm dev`에서만 동작하고 DB에 저장하지 않습니다.

## 부적절한 글 숨기기

`/admin`에서 숨기거나 복구합니다. 숨긴 소원은 하늘, 목록, 개수에서 빠지고 작성자는 수정하거나 다시 남길 수 없습니다. 관리자 화면을 쓸 수 없을 때는 SQL Editor에서 직접 처리합니다.

```sql
-- 번호 확인
select id, nickname, memo, created_at, deleted_at from public.wishes order by id desc limit 50;
-- 숨기기
update public.wishes set deleted_at = now() where id = 123;
-- 복구
update public.wishes set deleted_at = null where id = 123;
```

이미 열려 있는 화면에서는 몇 초에서 길게는 1분 안에 사라집니다.

## Vercel 배포

1. 저장소를 Vercel 프로젝트로 가져옵니다. 프레임워크는 Next.js로 자동 인식됩니다.
2. Settings의 Environment Variables에 위 환경 변수를 넣습니다. Preview에서도 확인하려면 Preview 환경에도 넣습니다. Preview가 운영 DB를 쓰면 시험 삼아 남긴 소원도 실제 하늘에 보입니다.
3. 도메인이 정해지면 `NEXT_PUBLIC_SITE_URL`에 `https://`를 포함해 적습니다. 비워 두면 공유 주소는 접속한 주소를, OG 이미지는 Vercel 운영 주소를 씁니다.
4. 배포한 뒤 환경 변수를 바꾸면 다시 배포해야 반영됩니다.

등록 횟수 제한은 서버 인스턴스의 메모리에 두는 간단한 방식이라 인스턴스가 여러 개면 느슨해집니다. 도배가 생기면 Vercel Firewall의 rate limit 규칙을 `/api/wishes`에 추가하세요.

## 12월 31일 배포 전 확인

운영 주소를 실제 휴대폰으로 열어 확인합니다. 가능하면 iPhone Safari, Android Chrome, Threads 앱 안의 브라우저에서 모두 봅니다.

- [ ] 첫 화면에 3D 밤하늘과 카운트다운이 보이고, 한 손가락으로 360도 둘러볼 수 있습니다.
- [ ] 돌릴 때 페이지가 함께 움직이지 않고, 손을 떼면 하늘이 부드럽게 멈춥니다.
- [ ] 키보드가 올라와도 닉네임, 소원 입력칸과 "남기기" 버튼이 보입니다.
- [ ] 별을 남기면 다른 휴대폰에서도 몇 초 안에 나타납니다.
- [ ] 새로고침해도 내 별이 남아 있고 수정할 수 있습니다.
- [ ] 별을 누르면 소원이 열리고, 드래그할 때는 열리지 않습니다.
- [ ] 새 소원을 남기면 별이 지평선에서 떠오르고, 다른 사람의 별에 반짝을 한 번 보낼 수 있습니다.
- [ ] 해돋이 뒤 별을 누르면 키워드 카드가 보이고 이미지를 저장할 수 있습니다.
- [ ] `/admin`에서 시험용 소원을 숨기면 하늘과 개수에서 빠집니다.
- [ ] 운영 주소에 `testTime`을 붙여도 아무 변화가 없습니다.
- [ ] Threads 글쓰기에 문구와 주소가 들어가고, 게시글 미리보기에 OG 이미지가 나옵니다.
- [ ] 이미지 저장이 되고, Threads 앱 안에서는 길게 눌러 저장하는 화면이 나옵니다.
- [ ] Preview 주소에서 `testTime`으로 마지막 10초부터 해돋이까지 끊김 없이 나옵니다.
- [ ] Supabase 프로젝트가 일시 정지 상태가 아니고, 요금제의 실시간 동시 접속 한도를 확인했습니다. 한도를 넘어도 4초마다 다시 조회해 반영합니다.

## 글꼴

`app/fonts`의 Pretendard는 OG 이미지에 쓰며 SIL Open Font License 1.1을 따릅니다. 전문은 `app/fonts/LICENSE.txt`에 있습니다.
