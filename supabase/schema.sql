-- =====================================================================
-- 필라테스 스튜디오 예약 앱 - 데이터베이스 설정
-- Supabase 대시보드 > SQL Editor 에 이 파일 전체를 붙여넣고 [Run] 하세요.
-- (새 프로젝트에서 한 번만 실행)
-- =====================================================================

-- ---------- 테이블 ----------

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text not null default '',
  phone text not null default '',
  role text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null default now()
);

-- 수강권 상품 (예: 10회권)
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sessions int not null check (sessions > 0),
  price int not null check (price > 0),
  valid_days int not null check (valid_days > 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 수업
create table public.classes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  instructor text not null default '',
  starts_at timestamptz not null,
  duration_min int not null default 50 check (duration_min > 0),
  capacity int not null default 6 check (capacity > 0),
  status text not null default 'open' check (status in ('open', 'cancelled')),
  created_at timestamptz not null default now()
);
create index classes_starts_at_idx on public.classes (starts_at);

-- 결제 내역
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid not null references public.plans(id),
  order_id text not null unique default gen_random_uuid()::text,
  order_name text not null,
  amount int not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  payment_key text,
  created_at timestamptz not null default now(),
  approved_at timestamptz
);
create index payments_user_idx on public.payments (user_id);

-- 회원이 보유한 수강권
create table public.passes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan_id uuid references public.plans(id),
  name text not null,
  total int not null check (total > 0),
  remaining int not null check (remaining >= 0),
  expires_at timestamptz not null,
  payment_id uuid unique references public.payments(id),
  created_at timestamptz not null default now()
);
create index passes_user_idx on public.passes (user_id);

-- 예약
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pass_id uuid references public.passes(id) on delete set null,
  status text not null default 'booked' check (status in ('booked', 'cancelled')),
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);
-- 같은 수업을 중복 예약할 수 없도록
create unique index bookings_one_per_class on public.bookings (class_id, user_id) where status = 'booked';
create index bookings_user_idx on public.bookings (user_id);

-- ---------- 공용 함수 ----------

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- 회원가입 시 프로필 자동 생성 (권한은 항상 일반회원)
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, phone)
  values (
    new.id,
    new.email,
    left(coalesce(new.raw_user_meta_data->>'name', ''), 50),
    left(coalesce(new.raw_user_meta_data->>'phone', ''), 20)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 보안 규칙 (RLS) ----------

alter table public.profiles enable row level security;
alter table public.plans    enable row level security;
alter table public.classes  enable row level security;
alter table public.payments enable row level security;
alter table public.passes   enable row level security;
alter table public.bookings enable row level security;

-- profiles: 본인 또는 관리자만 조회/수정. role(권한) 컬럼은 앱에서 절대 수정 불가.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (name, phone) on public.profiles to authenticated;

-- plans: 판매 중인 상품은 누구나 조회, 관리는 관리자만
create policy plans_select on public.plans for select
  using (active or public.is_admin());
create policy plans_admin_insert on public.plans for insert to authenticated
  with check (public.is_admin());
create policy plans_admin_update on public.plans for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- classes: 누구나 조회, 관리는 관리자만
create policy classes_select on public.classes for select using (true);
create policy classes_admin_insert on public.classes for insert to authenticated
  with check (public.is_admin());
create policy classes_admin_update on public.classes for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- payments: 본인/관리자 조회만. 생성·변경은 아래 함수와 서버(Edge Function)만 가능.
create policy payments_select on public.payments for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.payments from anon, authenticated;

-- passes: 본인/관리자 조회, 관리자만 직접 지급·수정
create policy passes_select on public.passes for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy passes_admin_insert on public.passes for insert to authenticated
  with check (public.is_admin());
create policy passes_admin_update on public.passes for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- bookings: 본인/관리자 조회만. 예약·취소는 아래 함수로만 가능.
create policy bookings_select on public.bookings for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.bookings from anon, authenticated;

-- ---------- 시간표 조회 (예약 인원 포함) ----------

create or replace function public.get_schedule(p_from timestamptz, p_to timestamptz)
returns table (
  id uuid, title text, instructor text, starts_at timestamptz,
  duration_min int, capacity int, status text,
  booked_count int, my_booking_id uuid
)
language sql stable security definer set search_path = public
as $$
  select c.id, c.title, c.instructor, c.starts_at, c.duration_min, c.capacity, c.status,
    (select count(*)::int from public.bookings b where b.class_id = c.id and b.status = 'booked'),
    (select b.id from public.bookings b
      where b.class_id = c.id and b.status = 'booked' and b.user_id = auth.uid() limit 1)
  from public.classes c
  where c.starts_at >= p_from and c.starts_at < p_to
  order by c.starts_at;
$$;

-- ---------- 예약하기 ----------
-- 정원 확인 + 수강권 1회 차감을 한 번에(동시에 눌러도 정원 초과 안 되게) 처리

create or replace function public.book_class(p_class_id uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_class public.classes%rowtype;
  v_count int;
  v_pass_id uuid;
  v_booking_id uuid;
begin
  if v_uid is null then raise exception '로그인이 필요합니다.'; end if;

  select * into v_class from public.classes where id = p_class_id for update;
  if not found then raise exception '수업을 찾을 수 없습니다.'; end if;
  if v_class.status <> 'open' then raise exception '취소된 수업입니다.'; end if;
  if v_class.starts_at <= now() then raise exception '이미 시작된 수업은 예약할 수 없습니다.'; end if;

  if exists (select 1 from public.bookings
             where class_id = p_class_id and user_id = v_uid and status = 'booked') then
    raise exception '이미 예약한 수업입니다.';
  end if;

  select count(*) into v_count from public.bookings
    where class_id = p_class_id and status = 'booked';
  if v_count >= v_class.capacity then raise exception '정원이 마감되었습니다.'; end if;

  -- 수업일까지 유효한 수강권 중 만료가 가장 빠른 것부터 사용
  select id into v_pass_id from public.passes
    where user_id = v_uid and remaining > 0 and expires_at >= v_class.starts_at
    order by expires_at
    limit 1
    for update;
  if v_pass_id is null then
    raise exception '사용 가능한 수강권이 없습니다. 수강권을 먼저 구매해 주세요.';
  end if;

  update public.passes set remaining = remaining - 1 where id = v_pass_id;

  insert into public.bookings (class_id, user_id, pass_id)
  values (p_class_id, v_uid, v_pass_id)
  returning id into v_booking_id;

  return v_booking_id;
end;
$$;

-- ---------- 예약 취소 ----------
-- 회원: 수업 시작 6시간 전까지만 취소 가능 (바꾸려면 아래 '6 hours' 와 src/lib/format.js 의 CANCEL_HOURS 를 함께 수정)
-- 관리자: 언제든 취소 가능. 취소하면 수강권 1회가 복구됩니다.

create or replace function public.cancel_booking(p_booking_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := public.is_admin();
  v_booking public.bookings%rowtype;
  v_starts timestamptz;
begin
  if v_uid is null then raise exception '로그인이 필요합니다.'; end if;

  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found or (v_booking.user_id <> v_uid and not v_admin) then
    raise exception '예약을 찾을 수 없습니다.';
  end if;
  if v_booking.status <> 'booked' then raise exception '이미 취소된 예약입니다.'; end if;

  select starts_at into v_starts from public.classes where id = v_booking.class_id;
  if not v_admin and v_starts - interval '6 hours' < now() then
    raise exception '수업 시작 6시간 전까지만 취소할 수 있습니다. 스튜디오로 문의해 주세요.';
  end if;

  update public.bookings set status = 'cancelled', cancelled_at = now() where id = p_booking_id;
  if v_booking.pass_id is not null then
    update public.passes set remaining = least(remaining + 1, total) where id = v_booking.pass_id;
  end if;
end;
$$;

-- ---------- (관리자) 수업 폐강: 예약 전원 취소 + 수강권 복구 ----------

create or replace function public.admin_cancel_class(p_class_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception '관리자만 사용할 수 있습니다.'; end if;

  perform 1 from public.classes where id = p_class_id for update;
  if not found then raise exception '수업을 찾을 수 없습니다.'; end if;

  update public.passes p
    set remaining = least(p.remaining + x.cnt, p.total)
    from (select pass_id, count(*)::int as cnt from public.bookings
          where class_id = p_class_id and status = 'booked' and pass_id is not null
          group by pass_id) x
    where p.id = x.pass_id;

  update public.bookings set status = 'cancelled', cancelled_at = now()
    where class_id = p_class_id and status = 'booked';

  update public.classes set status = 'cancelled' where id = p_class_id;
end;
$$;

-- ---------- 결제 주문 만들기 ----------
-- 금액은 반드시 서버(DB)의 상품 가격으로 정해집니다. (화면에서 금액 조작 불가)

create or replace function public.create_order(p_plan_id uuid)
returns json
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans%rowtype;
  v_pay public.payments%rowtype;
begin
  if v_uid is null then raise exception '로그인이 필요합니다.'; end if;

  select * into v_plan from public.plans where id = p_plan_id and active;
  if not found then raise exception '판매 중인 수강권이 아닙니다.'; end if;

  insert into public.payments (user_id, plan_id, order_name, amount)
  values (v_uid, v_plan.id, v_plan.name, v_plan.price)
  returning * into v_pay;

  return json_build_object(
    'order_id', v_pay.order_id, 'amount', v_pay.amount, 'order_name', v_pay.order_name);
end;
$$;

-- ---------- 결제 완료 처리 (서버 Edge Function 전용) ----------
-- 토스페이먼츠 승인이 끝난 뒤에만 호출됩니다. 같은 주문으로 두 번 불려도 수강권은 한 번만 지급됩니다.

create or replace function public.complete_payment(p_order_id text, p_payment_key text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_pay public.payments%rowtype;
  v_plan public.plans%rowtype;
  v_pass_id uuid;
begin
  select * into v_pay from public.payments where order_id = p_order_id for update;
  if not found then raise exception '주문을 찾을 수 없습니다.'; end if;

  if v_pay.status = 'paid' then
    select id into v_pass_id from public.passes where payment_id = v_pay.id;
    return v_pass_id;
  end if;

  select * into v_plan from public.plans where id = v_pay.plan_id;

  update public.payments
    set status = 'paid', payment_key = p_payment_key, approved_at = now()
    where id = v_pay.id;

  insert into public.passes (user_id, plan_id, name, total, remaining, expires_at, payment_id)
  values (v_pay.user_id, v_plan.id, v_plan.name, v_plan.sessions, v_plan.sessions,
          now() + make_interval(days => v_plan.valid_days), v_pay.id)
  returning id into v_pass_id;

  return v_pass_id;
end;
$$;

-- ---------- 함수 실행 권한 ----------

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.book_class(uuid) from public, anon;
revoke execute on function public.cancel_booking(uuid) from public, anon;
revoke execute on function public.admin_cancel_class(uuid) from public, anon;
revoke execute on function public.create_order(uuid) from public, anon;
revoke execute on function public.complete_payment(text, text) from public, anon, authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.get_schedule(timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.book_class(uuid) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.admin_cancel_class(uuid) to authenticated;
grant execute on function public.create_order(uuid) to authenticated;
grant execute on function public.complete_payment(text, text) to service_role;

-- ---------- 기본 수강권 상품 (가격은 관리자 페이지에서 새로 등록/중지할 수 있습니다) ----------

insert into public.plans (name, sessions, price, valid_days) values
  ('그룹 1회 체험권', 1, 20000, 14),
  ('그룹 10회권', 10, 180000, 60),
  ('그룹 20회권', 20, 320000, 120),
  ('그룹 30회권', 30, 450000, 180);

-- ---------- 테이블 접근 권한 (실제 허용 범위는 위 RLS 규칙이 다시 걸러냅니다) ----------

grant usage on schema public to anon, authenticated, service_role;
grant select on public.plans, public.classes to anon;
grant select on public.profiles, public.payments, public.bookings to authenticated;
grant select, insert, update on public.plans, public.classes, public.passes to authenticated;
grant all on all tables in schema public to service_role;
