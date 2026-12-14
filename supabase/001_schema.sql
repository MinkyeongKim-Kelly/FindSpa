-- =====================================================================
-- Fand Spa MVP 데이터베이스 스키마
-- 사용법: Supabase 대시보드 > SQL Editor > New query 에 전체를 붙여넣고 Run.
--        (처음 한 번만 실행. 다시 실행하면 "already exists" 오류가 납니다.)
-- 기준 문서: Fand-Spa-앱-기능정의서.md 6장(시설 데이터), 7장(필터)
-- =====================================================================

-- ---------- 값 목록(enum) ----------
create type facility_category as enum (
  'jjimjilbang',   -- 찜질방
  'spa',           -- 스파
  'hot_spring',    -- 온천
  'bathhouse',     -- 동네 목욕탕
  'hotel_spa',     -- 호텔·리조트 스파
  'private_bath'   -- 가족탕·개별탕
);

-- 민감 정책(문신 등)은 허용/불가/확인 필요 세 값으로 관리 (6장 데이터 규칙)
create type policy_value as enum ('allowed', 'not_allowed', 'unknown');

-- 검수 상태: 초안 → 검수 완료 → 노출 (8장)
create type review_status as enum ('draft', 'reviewed', 'published');

-- 운영 상태
create type operating_status as enum ('open', 'temporarily_closed', 'closed_permanently');

-- ---------- 관리자 ----------
create table admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;

-- ---------- 시설 ----------
create table facilities (
  id uuid primary key default gen_random_uuid(),
  slug text unique,                                  -- 샘플/대량 등록 시 식별용

  -- 기본
  name text not null,
  categories facility_category[] not null check (cardinality(categories) >= 1),
  summary text,
  phone text,
  website text,

  -- 위치 (MVP는 수도권 수백 곳 규모라 PostGIS 없이 위도/경도 범위로 조회)
  address text not null,
  lat double precision not null check (lat between 33 and 39),
  lng double precision not null check (lng between 124 and 132),
  nearest_station text,
  station_walk_min int,
  parking_available boolean,
  parking_free boolean,

  -- 영업 (요일별 시간은 business_hours 테이블)
  is_24h boolean not null default false,
  last_entry_minutes int,             -- 마감 N분 전 입장 종료
  holiday_note text,                  -- 정기 휴무 안내 문구 (예: 매주 월요일)

  -- 요금 (상세 요금표는 prices 테이블)
  base_adult_price int not null check (base_adult_price >= 0),  -- 필터·정렬 기준

  -- 탕·시설
  bath_types text[] not null default '{}',     -- hot, cold, outdoor, foot, sauna
  spring_water boolean not null default false,
  water_type text,                              -- 수질 유형
  sauna_rooms text[] not null default '{}',     -- bulhanjeungmak, salt, ice, charcoal, jade, yellow_clay
  has_private_bath boolean not null default false,

  -- 편의시설
  amenities text[] not null default '{}',       -- sleeping_room, restaurant, massage, kids, fitness, locker, wifi, charcoal_kiln

  -- 이용 정책
  tattoo_policy policy_value not null default 'unknown',
  pet_policy policy_value not null default 'unknown',
  overnight_policy policy_value not null default 'unknown',
  gender_separated boolean,
  mixed_bath boolean,
  age_limit text,

  -- 관리
  data_source text not null default 'manual',
  prices_checked_at date,
  hours_checked_at date,
  last_verified_at date,
  review_status review_status not null default 'draft',
  operating_status operating_status not null default 'open',
  favorite_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index facilities_lat_lng_idx on facilities (lat, lng);
create index facilities_status_idx on facilities (review_status, operating_status);

-- 요일별 영업시간. day_of_week: 0=일 ~ 6=토
-- close_time <= open_time 이면 다음 날 새벽까지 영업(예: 06:00~02:00)
-- 해당 요일 행이 없으면 그 요일은 정기 휴무
create table business_hours (
  facility_id uuid not null references facilities (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  open_time time not null,
  close_time time not null,
  primary key (facility_id, day_of_week)
);

-- 임시 휴무
create table closures (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references facilities (id) on delete cascade,
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  reason text
);

-- 요금표
create table prices (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references facilities (id) on delete cascade,
  audience text not null check (audience in ('adult', 'child', 'senior', 'extra')),
  time_slot text not null default 'all' check (time_slot in ('all', 'day', 'night', 'weekend')),
  label text not null,               -- 화면 표시용 (예: 성인 주간, 수건 추가)
  amount int not null check (amount >= 0),
  sort_order int not null default 0
);

-- 사진
create table photos (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references facilities (id) on delete cascade,
  url text not null,
  tag text not null default 'etc' check (tag in ('exterior', 'bath', 'lounge', 'restaurant', 'etc')),
  is_main boolean not null default false,
  source text,                       -- 출처·저작권 메모
  sort_order int not null default 0
);

-- 지하철역 (공공데이터: 전국도시철도역사정보표준데이터)
create table stations (
  id bigint generated always as identity primary key,
  name text not null,
  line text,
  lat double precision not null,
  lng double precision not null,
  unique (name, line)
);
create index stations_name_idx on stations (name);

-- ---------- 회원 기능 ----------
create table favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  facility_id uuid not null references facilities (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, facility_id)
);

-- 찜 수 자동 집계 (인기순 정렬용)
create or replace function update_favorite_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update facilities set favorite_count = favorite_count + 1 where id = new.facility_id;
  elsif tg_op = 'DELETE' then
    update facilities set favorite_count = greatest(favorite_count - 1, 0) where id = old.facility_id;
  end if;
  return null;
end $$;

create trigger favorites_count_trg
after insert or delete on favorites
for each row execute function update_favorite_count();

-- 정보 수정 제보 (F-17)
create table reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  facility_id uuid not null references facilities (id) on delete cascade,
  field text not null,               -- 요금, 영업시간, 폐업 등
  content text not null,
  photo_url text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  handled_at timestamptz
);

-- 공지 (F-18)
create table notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

-- 1:1 문의 (F-18)
create table inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text not null,
  answer text,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);

-- updated_at 자동 갱신
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger facilities_touch before update on facilities
for each row execute function touch_updated_at();

-- =====================================================================
-- 접근 권한 (Row Level Security)
-- 이용자: '노출' 상태이고 폐업이 아닌 시설만 조회
-- 관리자: 모든 데이터 읽기/쓰기
-- =====================================================================
alter table admins enable row level security;
alter table facilities enable row level security;
alter table business_hours enable row level security;
alter table closures enable row level security;
alter table prices enable row level security;
alter table photos enable row level security;
alter table stations enable row level security;
alter table favorites enable row level security;
alter table reports enable row level security;
alter table notices enable row level security;
alter table inquiries enable row level security;

create policy "admins: 본인 확인" on admins for select using (user_id = auth.uid());

create policy "시설: 공개 조회" on facilities for select
  using (review_status = 'published' and operating_status <> 'closed_permanently');
create policy "시설: 관리자" on facilities for all using (is_admin()) with check (is_admin());

-- 시설 하위 테이블은 상위 시설이 보이면 같이 보임
create policy "영업시간: 공개 조회" on business_hours for select
  using (exists (select 1 from facilities f where f.id = facility_id));
create policy "영업시간: 관리자" on business_hours for all using (is_admin()) with check (is_admin());

create policy "휴무: 공개 조회" on closures for select
  using (exists (select 1 from facilities f where f.id = facility_id));
create policy "휴무: 관리자" on closures for all using (is_admin()) with check (is_admin());

create policy "요금: 공개 조회" on prices for select
  using (exists (select 1 from facilities f where f.id = facility_id));
create policy "요금: 관리자" on prices for all using (is_admin()) with check (is_admin());

create policy "사진: 공개 조회" on photos for select
  using (exists (select 1 from facilities f where f.id = facility_id));
create policy "사진: 관리자" on photos for all using (is_admin()) with check (is_admin());

create policy "역: 공개 조회" on stations for select using (true);
create policy "역: 관리자" on stations for all using (is_admin()) with check (is_admin());

create policy "찜: 본인" on favorites for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "제보: 본인 작성" on reports for insert to authenticated
  with check (user_id = auth.uid());
create policy "제보: 본인 조회" on reports for select using (user_id = auth.uid());
create policy "제보: 관리자" on reports for all using (is_admin()) with check (is_admin());

create policy "공지: 공개 조회" on notices for select using (is_published);
create policy "공지: 관리자" on notices for all using (is_admin()) with check (is_admin());

create policy "문의: 본인 작성" on inquiries for insert to authenticated
  with check (user_id = auth.uid());
create policy "문의: 본인 조회" on inquiries for select using (user_id = auth.uid());
create policy "문의: 관리자" on inquiries for all using (is_admin()) with check (is_admin());
