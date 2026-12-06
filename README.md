# 필라테스 스튜디오 예약 웹앱

React + Supabase + 토스페이먼츠로 만든 예약 웹앱입니다.

- 회원: 회원가입 / 로그인 / 비밀번호 재설정, 주간 시간표 보기, 수업 예약·취소, 수강권 카드 결제, 마이페이지
- 관리자: 날짜별 예약자 명단·예약 취소, 회원 목록·수강권 직접 지급/횟수 수정/기간 연장, 수업 등록(매주 반복)·폐강, 수강권 상품 관리

> **먼저 알아두세요**
> - 이 코드는 작성만 된 상태이고 **아직 한 번도 실행·테스트되지 않았습니다.** 아래 순서대로 설정한 뒤, 반드시 토스 **테스트 키**로 가입 → 결제 → 예약 → 취소를 직접 해보고 나서 실제 운영을 시작하세요.
> - 실제 결제(라이브 키)를 받으려면 토스페이먼츠와 **전자결제 계약(사업자 심사)** 이 끝나야 합니다. 그 전에는 테스트 결제만 됩니다.
> - 실제 운영 전에는 **이용약관, 개인정보처리방침, 환불 규정** 페이지가 필요합니다(토스 심사에서도 확인합니다). 이 앱에는 포함되어 있지 않습니다.

---

## 배포 순서 (약 30~40분)

필요한 계정: [Supabase](https://supabase.com), [토스페이먼츠 개발자센터](https://developers.tosspayments.com), [GitHub](https://github.com), [Vercel](https://vercel.com) — 모두 무료로 시작할 수 있습니다.

### 1단계. Supabase 프로젝트 만들기

1. supabase.com 에 가입하고 **New project** 를 누릅니다. 지역(Region)은 **Northeast Asia (Seoul)** 을 고르세요.
2. 프로젝트가 만들어지면 왼쪽 메뉴 **SQL Editor** 를 엽니다.
3. 이 폴더의 `supabase/schema.sql` 파일 내용을 **전부 복사해 붙여넣고 Run** 을 누릅니다. "Success" 가 나오면 됩니다. (한 번만 실행하세요)
4. **Project Settings > API** (또는 API Keys) 에서 아래 두 값을 메모해 둡니다.
   - Project URL (`https://xxxx.supabase.co`)
   - `anon` `public` 키

### 2단계. 토스페이먼츠 키 준비

1. 토스페이먼츠 개발자센터에 가입하고 **API 키** 메뉴로 갑니다.
2. **"API 개별 연동 키"** 의 두 값을 메모합니다. ("결제위젯 연동 키"가 아닙니다)
   - 클라이언트 키: `test_ck_...`
   - 시크릿 키: `test_sk_...` ← **절대 남에게 보여주거나 깃허브에 올리면 안 됩니다**

### 3단계. 결제 승인 서버 함수 올리기 (Supabase Edge Function)

1. Supabase 대시보드 왼쪽 **Edge Functions** > **Deploy a new function** > **Via Editor** 를 누릅니다.
2. 함수 이름을 정확히 `confirm-payment` 로 입력합니다.
3. 이 폴더의 `supabase/functions/confirm-payment/index.ts` 내용을 전부 붙여넣고 **Deploy** 합니다.
4. **Edge Functions > Secrets** 에서 새 시크릿을 추가합니다.
   - 이름: `TOSS_SECRET_KEY`
   - 값: 2단계의 시크릿 키 (`test_sk_...`)

### 4단계. GitHub 에 코드 올리기

1. github.com 에서 **New repository** 를 만듭니다(Private 추천).
2. **uploading an existing file** 을 눌러 이 폴더 안의 파일을 전부 끌어다 놓고 Commit 합니다.
   - `.env` 파일을 만들었다면 **올리지 마세요.** (`.env.example` 은 올려도 됩니다)
   - `node_modules` 폴더가 있다면 올리지 마세요.

### 5단계. Vercel 로 배포하기

1. vercel.com 에 GitHub 계정으로 가입하고 **Add New > Project** 에서 방금 만든 저장소를 선택합니다.
2. **Environment Variables** 에 아래 4개를 넣습니다.

   | 이름 | 값 |
   |---|---|
   | `VITE_SUPABASE_URL` | 1단계의 Project URL |
   | `VITE_SUPABASE_ANON_KEY` | 1단계의 anon public 키 |
   | `VITE_TOSS_CLIENT_KEY` | 2단계의 클라이언트 키 (`test_ck_...`) |
   | `VITE_STUDIO_NAME` | 스튜디오 이름 (예: 온유 필라테스) |

3. **Deploy** 를 누르면 `https://내프로젝트.vercel.app` 주소가 생깁니다.

### 6단계. Supabase 에 사이트 주소 알려주기

Supabase 대시보드 **Authentication > URL Configuration** 에서

- **Site URL**: 5단계에서 받은 주소 (`https://내프로젝트.vercel.app`)
- **Redirect URLs**: `https://내프로젝트.vercel.app/**` 추가

이걸 하지 않으면 가입 인증 메일과 비밀번호 재설정 메일의 링크가 동작하지 않습니다.

### 7단계. 관리자 계정 만들기

1. 배포된 사이트에서 사장님 이메일로 **회원가입**하고, 받은 메일의 인증 링크를 누릅니다.
2. Supabase **SQL Editor** 에서 아래를 실행합니다(이메일만 바꾸세요).

   ```sql
   update public.profiles set role = 'admin' where email = '내이메일@example.com';
   ```

3. 사이트를 새로고침하면 상단에 **관리자** 메뉴가 보입니다. 관리자 지정은 보안을 위해 이 방법으로만 가능합니다.

### 8단계. 테스트해 보기

1. 관리자 > **수업 관리** 에서 수업을 몇 개 등록합니다.
2. **수강권** 메뉴에서 결제해 봅니다. 테스트 키 상태에서는 실제로 돈이 빠져나가지 않습니다.
3. 시간표에서 예약 → 마이페이지에서 취소 → 관리자 > 예약 관리에서 명단 확인.
4. 기본 수강권 가격은 예시입니다. 관리자 > **수강권 상품** 에서 예시 상품을 판매 중지하고 실제 상품을 등록하세요.

### 실제 결제로 전환하기

토스페이먼츠 계약이 끝나면 키 두 개만 바꾸면 됩니다.

- Vercel 환경변수 `VITE_TOSS_CLIENT_KEY` → `live_ck_...` 로 바꾸고 **Redeploy**
- Supabase Edge Functions Secrets `TOSS_SECRET_KEY` → `live_sk_...`

---

## 운영 시 알아둘 점

- **환불**: 앱에 환불 버튼은 없습니다. 토스페이먼츠 상점관리자에서 결제를 취소한 뒤, 관리자 > 회원 관리 > 수강권 > **횟수 수정** 으로 남은 횟수를 0으로 바꿔 주세요.
- **예약 취소 마감**: 회원은 수업 시작 6시간 전까지만 직접 취소할 수 있고, 관리자는 언제든 취소할 수 있습니다. 시간을 바꾸려면 `supabase/schema.sql` 의 `cancel_booking` 함수 안 `'6 hours'` 와 `src/lib/format.js` 의 `CANCEL_HOURS` 를 함께 바꿉니다.
- **폐강**: 수업을 폐강하면 예약이 모두 취소되고 수강권이 복구되지만, 회원에게 알림은 자동으로 가지 않습니다. 따로 연락해 주세요.
- **현금·계좌이체 회원**: 관리자 > 회원 관리 > 수강권 > **직접 지급** 으로 수강권을 넣어줄 수 있습니다.
- **가입 인증 메일**: Supabase 기본 메일은 시간당 발송 수가 매우 적습니다. 회원이 늘면 Authentication > Emails 에서 SMTP(예: Resend)를 연결하세요.
- **무료 요금제**: Supabase 무료 프로젝트는 일주일간 사용이 없으면 일시정지됩니다. 실제 운영은 유료(Pro) 요금제를 권장합니다.
- **결제는 됐는데 수강권이 안 보일 때**: 결제 완료 화면을 새로고침하면 다시 확인합니다. 그래도 안 되면 토스 상점관리자에서 결제 여부를 확인한 뒤 수강권을 직접 지급하세요.

## 보안 구조 (참고)

- 토스 시크릿 키는 Supabase Edge Function 안에서만 사용되고 브라우저에는 노출되지 않습니다.
- 결제 금액은 DB의 상품 가격으로 서버에서 정하고, 승인 전후로 주문 금액과 대조합니다. 같은 결제로 수강권이 두 번 지급되지 않습니다.
- 모든 테이블에 RLS(행 단위 보안)가 켜져 있어 회원은 자기 정보·예약·수강권·결제만 볼 수 있습니다.
- 예약/취소/수강권 차감은 DB 함수에서 한 번에 처리되어 동시에 눌러도 정원을 넘지 않습니다.
- 관리자 권한(role)은 앱에서 바꿀 수 없고 Supabase SQL Editor 에서만 지정할 수 있습니다.

## 내 컴퓨터에서 실행해 보기 (선택)

[Node.js](https://nodejs.org) 설치 후, 이 폴더에서:

```bash
cp .env.example .env   # .env 파일을 열어 값 채우기
npm install
npm run dev
```

로컬 주소(`http://localhost:5173`)에서 가입 메일 링크를 쓰려면 Supabase Redirect URLs 에 `http://localhost:5173/**` 도 추가하세요.

## 폴더 구조

```
supabase/schema.sql                       DB 테이블 · 보안 규칙 · 예약/결제 함수
supabase/functions/confirm-payment/       토스 결제 승인 서버 함수
src/pages/                                화면 (시간표, 로그인, 수강권, 마이페이지, 결제 결과)
src/pages/admin/                          관리자 화면 (예약, 회원, 수업, 수강권 상품)
src/context/AuthContext.jsx               로그인 상태
src/lib/                                  Supabase 연결, 날짜·금액 표시
```
