-- Fand Spa DB 처음 설치 (001 스키마 + 002 샘플 시설 30곳 + 003 관리자 기능)
-- 사용법: Supabase > SQL Editor > New query 에 이 파일 전체를 붙여넣고 Run.
-- 처음 한 번만 실행하세요. 중간에 오류가 나면 아무것도 바뀌지 않으니, 오류 문구를 알려 주세요.
-- 이 파일은 npm run db:bundle 로 만든 것입니다. 직접 고치지 말고 001~003 을 고친 뒤 다시 만드세요.

begin;

-- =====================================================================
-- 001_schema.sql
-- =====================================================================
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


-- =====================================================================
-- 002_seed_sample.sql
-- =====================================================================
-- 자동 생성 파일입니다. 직접 고치지 말고 data/sample-facilities.json 을 고친 뒤
-- npm run seed:sql 로 다시 만드세요.
-- 사용법: Supabase SQL Editor 에 전체를 붙여넣고 Run (001_schema.sql 실행 후)


delete from facilities where data_source = 'sample';

-- s01 한빛 불가마 찜질방
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s01', '한빛 불가마 찜질방', array['jjimjilbang']::facility_category[], '서울역 도보 5분, 불한증막과 소금방이 있는 24시간 찜질방', '02-0000-0001', null, '서울 중구 한강대로 일대 (샘플)', 37.553, 126.969, '서울역', 5, true, false, true, null, null, 13000, array['hot', 'cold', 'sauna']::text[], false, null, array['bulhanjeungmak', 'salt', 'ice']::text[], false, array['sleeping_room', 'restaurant', 'massage', 'locker', 'wifi']::text[], 'unknown', 'not_allowed', 'allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's01'), 0, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's01'), 1, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's01'), 2, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's01'), 3, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's01'), 4, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's01'), 5, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's01'), 6, '00:00', '00:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's01'), 'adult', 'day', '성인 주간', 13000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's01'), 'adult', 'night', '성인 야간', 15000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's01'), 'child', 'all', '아동', 9000, 2);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's01'), 'extra', 'all', '찜질복 추가', 2000, 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's01'), 'https://images.unsplash.com/photo-1790700908403-2f702c2d3354?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's01'), 'https://images.unsplash.com/photo-1707327085506-c4f31c951a1a?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's01'), 'https://images.unsplash.com/photo-1660735698223-23a4edefa264?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's01'), 'https://images.unsplash.com/photo-1786800093023-33e6b7b6e847?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's01'), 'https://images.unsplash.com/photo-1761303506087-9788d0a98e87?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s02 소담 스파라운지
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s02', '소담 스파라운지', array['spa', 'jjimjilbang']::facility_category[], '강남역 인근 도심형 스파, 피트니스와 라운지 함께 이용', '02-0000-0002', null, '서울 강남구 강남대로 일대 (샘플)', 37.499, 127.03, '강남역', 3, true, false, true, null, null, 18000, array['hot', 'cold', 'sauna']::text[], false, null, array['jade', 'ice']::text[], false, array['sleeping_room', 'restaurant', 'fitness', 'locker', 'wifi']::text[], 'not_allowed', 'not_allowed', 'allowed', true, null, '만 13세 이상 (야간)', 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's02'), 0, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's02'), 1, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's02'), 2, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's02'), 3, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's02'), 4, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's02'), 5, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's02'), 6, '00:00', '00:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's02'), 'adult', 'day', '성인 주간', 18000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's02'), 'adult', 'night', '성인 야간', 22000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's02'), 'adult', 'weekend', '성인 주말', 24000, 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's02'), 'https://images.unsplash.com/photo-1792942375784-7f76fee3e50d?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's02'), 'https://images.unsplash.com/photo-1784704161960-26770b684595?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's02'), 'https://images.unsplash.com/photo-1717356495389-6ab1e5ff9d84?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's02'), 'https://images.unsplash.com/photo-1774876549464-8be169a4669c?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's02'), 'https://images.unsplash.com/photo-1498654896293-37aacf113fd9?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s03 연남 동네목욕탕
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s03', '연남 동네목욕탕', array['bathhouse']::facility_category[], '새벽부터 여는 동네 대중탕, 월요일 휴무', '02-0000-0003', null, '서울 마포구 연남동 일대 (샘플)', 37.56, 126.922, '홍대입구역', 8, false, null, false, 30, '매주 월요일 휴무', 9000, array['hot', 'cold', 'sauna']::text[], false, null, '{}'::text[], false, array['massage', 'locker']::text[], 'allowed', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's03'), 0, '05:30', '20:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's03'), 2, '05:30', '20:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's03'), 3, '05:30', '20:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's03'), 4, '05:30', '20:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's03'), 5, '05:30', '20:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's03'), 6, '05:30', '20:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's03'), 'adult', 'all', '성인', 9000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's03'), 'child', 'all', '아동', 6000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's03'), 'extra', 'all', '세신', 25000, 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's03'), 'https://images.unsplash.com/photo-1617372607364-f55cb6fa0502?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's03'), 'https://images.unsplash.com/photo-1633618309980-ad765f2cea20?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's03'), 'https://images.unsplash.com/photo-1757940556610-a114be4733bf?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's03'), 'https://images.unsplash.com/photo-1776763018829-ad685e621871?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's03'), 'https://images.unsplash.com/photo-1590301157890-4810ed352733?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s04 호수 스파앤찜
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s04', '호수 스파앤찜', array['jjimjilbang', 'spa']::facility_category[], '석촌호수 근처 가족형 대형 찜질스파, 키즈존 보유', '02-0000-0004', null, '서울 송파구 잠실동 일대 (샘플)', 37.511, 127.098, '잠실역', 7, true, true, true, null, null, 16000, array['hot', 'cold', 'sauna', 'foot']::text[], false, null, array['bulhanjeungmak', 'salt', 'yellow_clay']::text[], false, array['sleeping_room', 'restaurant', 'kids', 'locker', 'wifi']::text[], 'unknown', 'not_allowed', 'allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's04'), 0, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's04'), 1, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's04'), 2, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's04'), 3, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's04'), 4, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's04'), 5, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's04'), 6, '00:00', '00:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's04'), 'adult', 'day', '성인 주간', 16000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's04'), 'adult', 'night', '성인 야간', 18000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's04'), 'child', 'all', '아동', 11000, 2);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's04'), 'senior', 'all', '경로', 12000, 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's04'), 'https://images.unsplash.com/photo-1559141956-f80d440ecd4a?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's04'), 'https://images.unsplash.com/photo-1764057145833-8baa3efbe58f?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's04'), 'https://images.unsplash.com/photo-1678988227223-45112511eca2?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's04'), 'https://images.unsplash.com/photo-1529290130-4ca3753253ae?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's04'), 'https://images.unsplash.com/photo-1609501676725-7186f017a4b7?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s05 자양 사우나
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s05', '자양 사우나', array['bathhouse']::facility_category[], '건대입구 근처 깔끔한 사우나 중심 목욕탕', '02-0000-0005', null, '서울 광진구 자양동 일대 (샘플)', 37.538, 127.071, '건대입구역', 6, true, true, false, 30, null, 9500, array['hot', 'cold', 'sauna']::text[], false, null, '{}'::text[], false, array['massage', 'locker', 'fitness']::text[], 'unknown', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's05'), 0, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's05'), 1, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's05'), 2, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's05'), 3, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's05'), 4, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's05'), 5, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's05'), 6, '05:00', '22:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's05'), 'adult', 'all', '성인', 9500, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's05'), 'child', 'all', '아동', 6000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's05'), 'https://images.unsplash.com/photo-1766485108563-4fa16ba48140?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's05'), 'https://images.unsplash.com/photo-1783094724116-ff5f8362a581?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's05'), 'https://images.unsplash.com/photo-1786799901347-e45b3e2d64ea?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's05'), 'https://images.unsplash.com/photo-1660735698223-23a4edefa264?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's05'), 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s06 신림 황토 찜질방
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s06', '신림 황토 찜질방', array['jjimjilbang']::facility_category[], '새벽 2시까지 운영하는 황토방 찜질방', '02-0000-0006', null, '서울 관악구 신림동 일대 (샘플)', 37.485, 126.931, '신림역', 4, false, null, false, null, null, 11000, array['hot', 'cold']::text[], false, null, array['yellow_clay', 'salt']::text[], false, array['restaurant', 'locker', 'wifi']::text[], 'allowed', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's06'), 0, '06:00', '02:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's06'), 1, '06:00', '02:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's06'), 2, '06:00', '02:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's06'), 3, '06:00', '02:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's06'), 4, '06:00', '02:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's06'), 5, '06:00', '02:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's06'), 6, '06:00', '02:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's06'), 'adult', 'all', '성인', 11000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's06'), 'child', 'all', '아동', 8000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's06'), 'https://images.unsplash.com/photo-1757937176646-d943553b5f09?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's06'), 'https://images.unsplash.com/photo-1676302144341-10563603f99a?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's06'), 'https://images.unsplash.com/photo-1773924093206-9a433a14bb44?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's06'), 'https://images.unsplash.com/photo-1717356495389-6ab1e5ff9d84?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's06'), 'https://images.unsplash.com/photo-1635363638580-c2809d049eee?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s07 불암 가족탕
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s07', '불암 가족탕', array['private_bath', 'bathhouse']::facility_category[], '가족 단위로 빌려 쓰는 개별탕, 화요일 휴무', '02-0000-0007', null, '서울 노원구 상계동 일대 (샘플)', 37.654, 127.064, '노원역', 10, true, true, false, null, '매주 화요일 휴무', 30000, array['hot']::text[], false, null, '{}'::text[], true, array['wifi']::text[], 'allowed', 'not_allowed', 'not_allowed', false, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's07'), 0, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's07'), 1, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's07'), 3, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's07'), 4, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's07'), 5, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's07'), 6, '10:00', '22:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's07'), 'adult', 'all', '가족탕 1시간 (4인)', 30000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's07'), 'adult', 'weekend', '가족탕 1시간 주말 (4인)', 35000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's07'), 'extra', 'all', '인원 추가 (1인)', 5000, 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's07'), 'https://images.unsplash.com/photo-1759302354886-f2c37dd3dd8c?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's07'), 'https://images.unsplash.com/photo-1582490841511-81e1363fb48c?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's07'), 'https://images.unsplash.com/photo-1672983665896-e02f28d14173?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's07'), 'https://images.unsplash.com/photo-1757940556610-a114be4733bf?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's07'), 'https://images.unsplash.com/photo-1771339140258-17f090ef6007?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s08 영등포 24 사우나
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s08', '영등포 24 사우나', array['bathhouse']::facility_category[], '영등포역 앞 24시간 사우나', '02-0000-0008', null, '서울 영등포구 영등포동 일대 (샘플)', 37.517, 126.905, '영등포역', 2, false, null, true, null, null, 10000, array['hot', 'cold', 'sauna']::text[], false, null, '{}'::text[], false, array['sleeping_room', 'locker', 'massage']::text[], 'unknown', 'not_allowed', 'allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's08'), 0, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's08'), 1, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's08'), 2, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's08'), 3, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's08'), 4, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's08'), 5, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's08'), 6, '00:00', '00:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's08'), 'adult', 'day', '성인 주간', 10000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's08'), 'adult', 'night', '성인 야간', 13000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's08'), 'https://images.unsplash.com/photo-1764942711945-32b66ef549cd?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's08'), 'https://images.unsplash.com/photo-1773423386572-4ad451dc6c26?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's08'), 'https://images.unsplash.com/photo-1633839323577-fe4bd3079fab?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's08'), 'https://images.unsplash.com/photo-1678988227223-45112511eca2?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's08'), 'https://images.unsplash.com/photo-1761303506087-9788d0a98e87?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s09 성동 숯가마 찜질
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s09', '성동 숯가마 찜질', array['jjimjilbang']::facility_category[], '참숯 가마가 있는 찜질방, 자정까지 운영', '02-0000-0009', null, '서울 성동구 행당동 일대 (샘플)', 37.562, 127.035, '왕십리역', 6, true, false, false, 60, null, 12000, array['hot', 'cold']::text[], false, null, array['charcoal', 'bulhanjeungmak']::text[], false, array['charcoal_kiln', 'restaurant', 'locker']::text[], 'unknown', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's09'), 0, '05:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's09'), 1, '05:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's09'), 2, '05:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's09'), 3, '05:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's09'), 4, '05:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's09'), 5, '05:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's09'), 6, '05:00', '00:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's09'), 'adult', 'all', '성인', 12000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's09'), 'child', 'all', '아동', 8000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's09'), 'https://images.unsplash.com/photo-1568729937315-2ef5ee9cf4f2?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's09'), 'https://images.unsplash.com/photo-1776763019081-dd0b07a19846?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's09'), 'https://images.unsplash.com/photo-1786799966417-bead801334e7?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's09'), 'https://images.unsplash.com/photo-1786799901347-e45b3e2d64ea?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's09'), 'https://images.unsplash.com/photo-1498654896293-37aacf113fd9?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s10 한강뷰 스파
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s10', '한강뷰 스파', array['spa']::facility_category[], '한강이 보이는 수영복 착용 스파, 주말 연장 운영', '02-0000-0010', null, '서울 용산구 이촌동 일대 (샘플)', 37.528, 126.963, '용산역', 12, true, false, false, 60, null, 25000, array['hot', 'outdoor', 'sauna']::text[], false, null, '{}'::text[], false, array['restaurant', 'locker', 'wifi']::text[], 'not_allowed', 'not_allowed', 'not_allowed', false, true, '수영복 착용 필수', 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's10'), 0, '09:00', '23:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's10'), 1, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's10'), 2, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's10'), 3, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's10'), 4, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's10'), 5, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's10'), 6, '09:00', '23:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's10'), 'adult', 'day', '성인 평일', 25000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's10'), 'adult', 'weekend', '성인 주말', 32000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's10'), 'child', 'all', '아동', 18000, 2);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's10'), 'extra', 'all', '수영복 대여', 5000, 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's10'), 'https://images.unsplash.com/photo-1604609165678-096d20fab1ad?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's10'), 'https://images.unsplash.com/photo-1603077864615-538e955d1ad1?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's10'), 'https://images.unsplash.com/photo-1757940661240-f2e8d2ff93bf?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's10'), 'https://images.unsplash.com/photo-1773924093206-9a433a14bb44?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's10'), 'https://images.unsplash.com/photo-1590301157890-4810ed352733?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s11 종로 목욕탕
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s11', '종로 목욕탕', array['bathhouse']::facility_category[], '오래된 동네 목욕탕, 일요일 휴무', '02-0000-0011', null, '서울 종로구 종로3가 일대 (샘플)', 37.572, 126.993, '종로3가역', 3, false, null, false, null, '매주 일요일 휴무', 8000, array['hot', 'cold']::text[], false, null, '{}'::text[], false, array['massage']::text[], 'allowed', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's11'), 1, '06:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's11'), 2, '06:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's11'), 3, '06:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's11'), 4, '06:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's11'), 5, '06:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's11'), 6, '06:00', '19:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's11'), 'adult', 'all', '성인', 8000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's11'), 'child', 'all', '아동', 5000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's11'), 'senior', 'all', '경로', 6000, 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's11'), 'https://images.unsplash.com/photo-1790700908403-2f702c2d3354?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's11'), 'https://images.unsplash.com/photo-1707327085506-c4f31c951a1a?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's11'), 'https://images.unsplash.com/photo-1712659604528-b179a3634560?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's11'), 'https://images.unsplash.com/photo-1672983665896-e02f28d14173?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's11'), 'https://images.unsplash.com/photo-1609501676725-7186f017a4b7?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s12 북한산 찜질스파
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s12', '북한산 찜질스파', array['jjimjilbang']::facility_category[], '등산 후 들르기 좋은 24시간 찜질방', '02-0000-0012', null, '서울 강북구 수유동 일대 (샘플)', 37.639, 127.024, '수유역', 9, true, true, true, null, null, 12000, array['hot', 'cold', 'sauna']::text[], false, null, array['bulhanjeungmak', 'ice', 'jade']::text[], false, array['sleeping_room', 'restaurant', 'massage', 'locker']::text[], 'unknown', 'not_allowed', 'allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's12'), 0, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's12'), 1, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's12'), 2, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's12'), 3, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's12'), 4, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's12'), 5, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's12'), 6, '00:00', '00:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's12'), 'adult', 'day', '성인 주간', 12000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's12'), 'adult', 'night', '성인 야간', 14000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's12'), 'child', 'all', '아동', 8000, 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's12'), 'https://images.unsplash.com/photo-1792942375784-7f76fee3e50d?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's12'), 'https://images.unsplash.com/photo-1784704161960-26770b684595?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's12'), 'https://images.unsplash.com/photo-1786800093023-33e6b7b6e847?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's12'), 'https://images.unsplash.com/photo-1633839323577-fe4bd3079fab?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's12'), 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s13 오목 키즈스파
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s13', '오목 키즈스파', array['spa']::facility_category[], '아이와 함께 가기 좋은 실내 물놀이 스파', '02-0000-0013', null, '서울 양천구 목동 일대 (샘플)', 37.526, 126.876, '오목교역', 5, true, false, false, 60, null, 22000, array['hot', 'foot']::text[], false, null, '{}'::text[], false, array['kids', 'restaurant', 'locker', 'wifi']::text[], 'unknown', 'not_allowed', 'not_allowed', false, true, '수영복 착용 필수', 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's13'), 0, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's13'), 1, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's13'), 2, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's13'), 3, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's13'), 4, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's13'), 5, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's13'), 6, '09:00', '21:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's13'), 'adult', 'all', '성인', 22000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's13'), 'child', 'all', '아동', 17000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's13'), 'https://images.unsplash.com/photo-1617372607364-f55cb6fa0502?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's13'), 'https://images.unsplash.com/photo-1633618309980-ad765f2cea20?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's13'), 'https://images.unsplash.com/photo-1774876549464-8be169a4669c?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's13'), 'https://images.unsplash.com/photo-1786799966417-bead801334e7?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's13'), 'https://images.unsplash.com/photo-1635363638580-c2809d049eee?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s14 사당 소금방 찜질
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s14', '사당 소금방 찜질', array['jjimjilbang']::facility_category[], '소금방이 유명한 찜질방 (현재 내부 수리로 임시 휴무)', '02-0000-0014', null, '서울 동작구 사당동 일대 (샘플)', 37.477, 126.98, '사당역', 4, false, null, true, null, null, 12000, array['hot', 'cold']::text[], false, null, array['salt', 'ice']::text[], false, array['sleeping_room', 'restaurant', 'locker']::text[], 'unknown', 'not_allowed', 'allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's14'), 0, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's14'), 1, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's14'), 2, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's14'), 3, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's14'), 4, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's14'), 5, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's14'), 6, '00:00', '00:00');
insert into closures (facility_id, start_date, end_date, reason) values ((select id from facilities where slug = 's14'), '2026-12-10', '2027-01-10', '내부 수리');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's14'), 'adult', 'all', '성인', 12000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's14'), 'child', 'all', '아동', 8000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's14'), 'https://images.unsplash.com/photo-1559141956-f80d440ecd4a?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's14'), 'https://images.unsplash.com/photo-1764057145833-8baa3efbe58f?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's14'), 'https://images.unsplash.com/photo-1776763018829-ad685e621871?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's14'), 'https://images.unsplash.com/photo-1757940661240-f2e8d2ff93bf?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's14'), 'https://images.unsplash.com/photo-1771339140258-17f090ef6007?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s15 천호 대중탕
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s15', '천호 대중탕', array['bathhouse']::facility_category[], '검수 대기 중인 시설 (앱에 노출되면 안 됨 — 초안 상태 테스트용)', '02-0000-0015', null, '서울 강동구 천호동 일대 (샘플)', 37.539, 127.125, '천호역', 5, false, null, false, null, '매주 수요일 휴무', 9000, array['hot', 'cold']::text[], false, null, '{}'::text[], false, array['locker']::text[], 'unknown', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'draft', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's15'), 0, '05:30', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's15'), 1, '05:30', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's15'), 2, '05:30', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's15'), 4, '05:30', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's15'), 5, '05:30', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's15'), 6, '05:30', '21:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's15'), 'adult', 'all', '성인', 9000, 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's15'), 'https://images.unsplash.com/photo-1766485108563-4fa16ba48140?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's15'), 'https://images.unsplash.com/photo-1783094724116-ff5f8362a581?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's15'), 'https://images.unsplash.com/photo-1529290130-4ca3753253ae?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's15'), 'https://images.unsplash.com/photo-1712659604528-b179a3634560?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's15'), 'https://images.unsplash.com/photo-1761303506087-9788d0a98e87?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s16 여의 호텔 스파
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s16', '여의 호텔 스파', array['hotel_spa']::facility_category[], '호텔 부속 스파, 투숙객이 아니어도 당일 이용 가능', '02-0000-0016', null, '서울 영등포구 여의도동 일대 (샘플)', 37.522, 126.926, '여의도역', 6, true, false, false, 60, null, 45000, array['hot', 'cold', 'sauna']::text[], false, null, '{}'::text[], false, array['fitness', 'locker', 'wifi']::text[], 'not_allowed', 'not_allowed', 'not_allowed', true, null, '만 16세 이상', 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's16'), 0, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's16'), 1, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's16'), 2, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's16'), 3, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's16'), 4, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's16'), 5, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's16'), 6, '07:00', '22:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's16'), 'adult', 'all', '성인 (비투숙)', 45000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's16'), 'adult', 'weekend', '성인 주말 (비투숙)', 55000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's16'), 'https://images.unsplash.com/photo-1757937176646-d943553b5f09?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's16'), 'https://images.unsplash.com/photo-1676302144341-10563603f99a?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's16'), 'https://images.unsplash.com/photo-1660735698223-23a4edefa264?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's16'), 'https://images.unsplash.com/photo-1786800093023-33e6b7b6e847?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's16'), 'https://images.unsplash.com/photo-1498654896293-37aacf113fd9?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s17 팔달 온천랜드
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s17', '팔달 온천랜드', array['hot_spring', 'jjimjilbang']::facility_category[], '온천수를 쓰는 24시간 찜질 온천', '031-0000-0017', null, '경기 수원시 팔달구 일대 (샘플)', 37.267, 127.002, '수원역', 7, true, true, true, null, null, 14000, array['hot', 'cold', 'sauna']::text[], true, '알칼리성 단순천', array['bulhanjeungmak', 'salt']::text[], false, array['sleeping_room', 'restaurant', 'massage', 'locker', 'wifi']::text[], 'unknown', 'not_allowed', 'allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's17'), 0, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's17'), 1, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's17'), 2, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's17'), 3, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's17'), 4, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's17'), 5, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's17'), 6, '00:00', '00:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's17'), 'adult', 'day', '성인 주간', 14000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's17'), 'adult', 'night', '성인 야간', 16000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's17'), 'child', 'all', '아동', 10000, 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's17'), 'https://images.unsplash.com/photo-1759302354886-f2c37dd3dd8c?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's17'), 'https://images.unsplash.com/photo-1582490841511-81e1363fb48c?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's17'), 'https://images.unsplash.com/photo-1717356495389-6ab1e5ff9d84?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's17'), 'https://images.unsplash.com/photo-1774876549464-8be169a4669c?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's17'), 'https://images.unsplash.com/photo-1590301157890-4810ed352733?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s18 서현 스파월드
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s18', '서현 스파월드', array['spa', 'jjimjilbang']::facility_category[], '분당 서현역 앞 대형 스파, 키즈존과 피트니스 보유', '031-0000-0018', null, '경기 성남시 분당구 서현동 일대 (샘플)', 37.386, 127.122, '서현역', 3, true, false, true, null, null, 17000, array['hot', 'cold', 'sauna', 'foot']::text[], false, null, array['jade', 'salt', 'ice']::text[], false, array['sleeping_room', 'restaurant', 'kids', 'fitness', 'locker', 'wifi']::text[], 'not_allowed', 'not_allowed', 'allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's18'), 0, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's18'), 1, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's18'), 2, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's18'), 3, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's18'), 4, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's18'), 5, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's18'), 6, '00:00', '00:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's18'), 'adult', 'day', '성인 주간', 17000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's18'), 'adult', 'night', '성인 야간', 20000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's18'), 'child', 'all', '아동', 12000, 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's18'), 'https://images.unsplash.com/photo-1764942711945-32b66ef549cd?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's18'), 'https://images.unsplash.com/photo-1773423386572-4ad451dc6c26?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's18'), 'https://images.unsplash.com/photo-1757940556610-a114be4733bf?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's18'), 'https://images.unsplash.com/photo-1776763018829-ad685e621871?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's18'), 'https://images.unsplash.com/photo-1609501676725-7186f017a4b7?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s19 호수공원 찜질방
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s19', '호수공원 찜질방', array['jjimjilbang']::facility_category[], '일산 호수공원 근처 24시간 찜질방', '031-0000-0019', null, '경기 고양시 일산동구 일대 (샘플)', 37.659, 126.77, '정발산역', 5, true, true, true, null, null, 13000, array['hot', 'cold']::text[], false, null, array['bulhanjeungmak', 'yellow_clay']::text[], false, array['sleeping_room', 'restaurant', 'kids', 'locker']::text[], 'unknown', 'not_allowed', 'allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's19'), 0, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's19'), 1, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's19'), 2, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's19'), 3, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's19'), 4, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's19'), 5, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's19'), 6, '00:00', '00:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's19'), 'adult', 'all', '성인', 13000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's19'), 'child', 'all', '아동', 9000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's19'), 'https://images.unsplash.com/photo-1568729937315-2ef5ee9cf4f2?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's19'), 'https://images.unsplash.com/photo-1776763019081-dd0b07a19846?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's19'), 'https://images.unsplash.com/photo-1678988227223-45112511eca2?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's19'), 'https://images.unsplash.com/photo-1529290130-4ca3753253ae?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's19'), 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s20 부천 목욕센터
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s20', '부천 목욕센터', array['bathhouse']::facility_category[], '부천역 근처 대중목욕탕', '032-0000-0020', null, '경기 부천시 원미구 일대 (샘플)', 37.485, 126.784, '부천역', 4, true, true, false, null, null, 9000, array['hot', 'cold', 'sauna']::text[], false, null, '{}'::text[], false, array['massage', 'locker']::text[], 'allowed', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's20'), 0, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's20'), 1, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's20'), 2, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's20'), 3, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's20'), 4, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's20'), 5, '05:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's20'), 6, '05:00', '22:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's20'), 'adult', 'all', '성인', 9000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's20'), 'child', 'all', '아동', 6000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's20'), 'https://images.unsplash.com/photo-1604609165678-096d20fab1ad?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's20'), 'https://images.unsplash.com/photo-1603077864615-538e955d1ad1?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's20'), 'https://images.unsplash.com/photo-1786799901347-e45b3e2d64ea?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's20'), 'https://images.unsplash.com/photo-1660735698223-23a4edefa264?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's20'), 'https://images.unsplash.com/photo-1635363638580-c2809d049eee?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s21 범계 사우나
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s21', '범계 사우나', array['bathhouse']::facility_category[], '범계역 상가 내 사우나, 월요일 휴무', '031-0000-0021', null, '경기 안양시 동안구 일대 (샘플)', 37.39, 126.952, '범계역', 2, true, false, false, 30, '매주 월요일 휴무', 9000, array['hot', 'cold', 'sauna']::text[], false, null, '{}'::text[], false, array['locker', 'fitness']::text[], 'unknown', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's21'), 0, '05:30', '21:30');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's21'), 2, '05:30', '21:30');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's21'), 3, '05:30', '21:30');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's21'), 4, '05:30', '21:30');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's21'), 5, '05:30', '21:30');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's21'), 6, '05:30', '21:30');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's21'), 'adult', 'all', '성인', 9000, 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's21'), 'https://images.unsplash.com/photo-1790700908403-2f702c2d3354?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's21'), 'https://images.unsplash.com/photo-1707327085506-c4f31c951a1a?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's21'), 'https://images.unsplash.com/photo-1773924093206-9a433a14bb44?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's21'), 'https://images.unsplash.com/photo-1717356495389-6ab1e5ff9d84?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's21'), 'https://images.unsplash.com/photo-1771339140258-17f090ef6007?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s22 회룡 가족탕
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s22', '회룡 가족탕', array['private_bath']::facility_category[], '개별 객실형 가족탕, 예약 권장', '031-0000-0022', null, '경기 의정부시 호원동 일대 (샘플)', 37.739, 127.045, '의정부역', 15, true, true, false, null, null, 35000, array['hot']::text[], false, null, '{}'::text[], true, array['wifi']::text[], 'allowed', 'unknown', 'not_allowed', false, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's22'), 0, '10:00', '23:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's22'), 1, '10:00', '23:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's22'), 2, '10:00', '23:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's22'), 3, '10:00', '23:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's22'), 4, '10:00', '23:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's22'), 5, '10:00', '23:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's22'), 6, '10:00', '23:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's22'), 'adult', 'all', '개별탕 1시간 (4인)', 35000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's22'), 'adult', 'night', '개별탕 1시간 야간 (4인)', 40000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's22'), 'https://images.unsplash.com/photo-1792942375784-7f76fee3e50d?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's22'), 'https://images.unsplash.com/photo-1784704161960-26770b684595?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's22'), 'https://images.unsplash.com/photo-1672983665896-e02f28d14173?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's22'), 'https://images.unsplash.com/photo-1757940556610-a114be4733bf?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's22'), 'https://images.unsplash.com/photo-1761303506087-9788d0a98e87?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s23 설봉 온천
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s23', '설봉 온천', array['hot_spring']::facility_category[], '노천탕이 있는 온천 목욕탕', '031-0000-0023', null, '경기 이천시 일대 (샘플)', 37.275, 127.44, '이천역', 25, true, true, false, 60, null, 12000, array['hot', 'cold', 'outdoor', 'sauna']::text[], true, '알칼리성 단순천', '{}'::text[], false, array['restaurant', 'locker', 'massage']::text[], 'unknown', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's23'), 0, '06:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's23'), 1, '06:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's23'), 2, '06:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's23'), 3, '06:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's23'), 4, '06:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's23'), 5, '06:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's23'), 6, '06:00', '21:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's23'), 'adult', 'all', '성인', 12000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's23'), 'child', 'all', '아동', 8000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's23'), 'senior', 'all', '경로', 9000, 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's23'), 'https://images.unsplash.com/photo-1617372607364-f55cb6fa0502?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's23'), 'https://images.unsplash.com/photo-1633618309980-ad765f2cea20?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's23'), 'https://images.unsplash.com/photo-1633839323577-fe4bd3079fab?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's23'), 'https://images.unsplash.com/photo-1678988227223-45112511eca2?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's23'), 'https://images.unsplash.com/photo-1498654896293-37aacf113fd9?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s24 신북 노천온천
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s24', '신북 노천온천', array['hot_spring', 'spa']::facility_category[], '산속 노천 온천, 족욕장과 수영복 스파 구역', '031-0000-0024', null, '경기 포천시 신북면 일대 (샘플)', 37.93, 127.2, null, null, true, true, false, 60, null, 20000, array['hot', 'cold', 'outdoor', 'foot', 'sauna']::text[], true, '중탄산나트륨천', '{}'::text[], false, array['restaurant', 'kids', 'locker']::text[], 'not_allowed', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's24'), 0, '08:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's24'), 1, '09:00', '20:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's24'), 2, '09:00', '20:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's24'), 3, '09:00', '20:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's24'), 4, '09:00', '20:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's24'), 5, '09:00', '20:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's24'), 6, '08:00', '21:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's24'), 'adult', 'day', '성인 평일', 20000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's24'), 'adult', 'weekend', '성인 주말', 26000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's24'), 'child', 'all', '아동', 14000, 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's24'), 'https://images.unsplash.com/photo-1559141956-f80d440ecd4a?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's24'), 'https://images.unsplash.com/photo-1764057145833-8baa3efbe58f?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's24'), 'https://images.unsplash.com/photo-1786799966417-bead801334e7?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's24'), 'https://images.unsplash.com/photo-1786799901347-e45b3e2d64ea?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's24'), 'https://images.unsplash.com/photo-1590301157890-4810ed352733?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s25 청평 리조트 스파
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s25', '청평 리조트 스파', array['hotel_spa', 'spa']::facility_category[], '리조트 부속 스파, 당일 이용 가능', '031-0000-0025', null, '경기 가평군 청평면 일대 (샘플)', 37.737, 127.425, '청평역', 20, true, true, false, 60, null, 35000, array['hot', 'outdoor', 'sauna']::text[], false, null, '{}'::text[], false, array['restaurant', 'kids', 'locker', 'wifi']::text[], 'not_allowed', 'not_allowed', 'allowed', false, true, '수영복 착용 필수', 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's25'), 0, '10:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's25'), 1, '10:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's25'), 2, '10:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's25'), 3, '10:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's25'), 4, '10:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's25'), 5, '10:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's25'), 6, '10:00', '19:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's25'), 'adult', 'all', '성인 (비투숙)', 35000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's25'), 'child', 'all', '아동 (비투숙)', 25000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's25'), 'https://images.unsplash.com/photo-1766485108563-4fa16ba48140?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's25'), 'https://images.unsplash.com/photo-1783094724116-ff5f8362a581?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's25'), 'https://images.unsplash.com/photo-1757940661240-f2e8d2ff93bf?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's25'), 'https://images.unsplash.com/photo-1773924093206-9a433a14bb44?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's25'), 'https://images.unsplash.com/photo-1609501676725-7186f017a4b7?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s26 율암 온천 가족탕
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s26', '율암 온천 가족탕', array['hot_spring', 'private_bath']::facility_category[], '온천수 개별탕을 시간 단위로 대여', '031-0000-0026', null, '경기 화성시 팔탄면 일대 (샘플)', 37.158, 126.955, null, null, true, true, false, null, null, 40000, array['hot', 'cold']::text[], true, '알칼리성 단순천', '{}'::text[], true, array['locker']::text[], 'allowed', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's26'), 0, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's26'), 1, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's26'), 2, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's26'), 3, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's26'), 4, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's26'), 5, '09:00', '21:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's26'), 6, '09:00', '21:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's26'), 'adult', 'all', '가족탕 1시간 (4인)', 40000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's26'), 'extra', 'all', '대중탕 성인', 10000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's26'), 'https://images.unsplash.com/photo-1757937176646-d943553b5f09?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's26'), 'https://images.unsplash.com/photo-1676302144341-10563603f99a?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's26'), 'https://images.unsplash.com/photo-1712659604528-b179a3634560?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's26'), 'https://images.unsplash.com/photo-1672983665896-e02f28d14173?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's26'), 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s27 부평 대형찜질방
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s27', '부평 대형찜질방', array['jjimjilbang']::facility_category[], '부평역 인근 대형 24시간 찜질방, 키즈존 보유', '032-0000-0027', null, '인천 부평구 부평동 일대 (샘플)', 37.49, 126.723, '부평역', 5, true, false, true, null, null, 12000, array['hot', 'cold', 'sauna']::text[], false, null, array['bulhanjeungmak', 'salt', 'ice', 'charcoal']::text[], false, array['sleeping_room', 'restaurant', 'kids', 'massage', 'locker', 'wifi', 'charcoal_kiln']::text[], 'unknown', 'not_allowed', 'allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's27'), 0, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's27'), 1, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's27'), 2, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's27'), 3, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's27'), 4, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's27'), 5, '00:00', '00:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's27'), 6, '00:00', '00:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's27'), 'adult', 'day', '성인 주간', 12000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's27'), 'adult', 'night', '성인 야간', 14000, 1);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's27'), 'child', 'all', '아동', 8000, 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's27'), 'https://images.unsplash.com/photo-1759302354886-f2c37dd3dd8c?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's27'), 'https://images.unsplash.com/photo-1582490841511-81e1363fb48c?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's27'), 'https://images.unsplash.com/photo-1786800093023-33e6b7b6e847?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's27'), 'https://images.unsplash.com/photo-1633839323577-fe4bd3079fab?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's27'), 'https://images.unsplash.com/photo-1635363638580-c2809d049eee?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s28 센트럴 스파
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s28', '센트럴 스파', array['spa']::facility_category[], '송도 도심형 스파 라운지', '032-0000-0028', null, '인천 연수구 송도동 일대 (샘플)', 37.392, 126.64, '센트럴파크역', 4, true, false, false, null, null, 28000, array['hot', 'cold', 'sauna']::text[], false, null, '{}'::text[], false, array['restaurant', 'fitness', 'locker', 'wifi']::text[], 'not_allowed', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's28'), 0, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's28'), 1, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's28'), 2, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's28'), 3, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's28'), 4, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's28'), 5, '10:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's28'), 6, '10:00', '22:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's28'), 'adult', 'all', '성인', 28000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's28'), 'adult', 'weekend', '성인 주말', 33000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's28'), 'https://images.unsplash.com/photo-1764942711945-32b66ef549cd?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's28'), 'https://images.unsplash.com/photo-1773423386572-4ad451dc6c26?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's28'), 'https://images.unsplash.com/photo-1774876549464-8be169a4669c?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's28'), 'https://images.unsplash.com/photo-1786799966417-bead801334e7?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's28'), 'https://images.unsplash.com/photo-1771339140258-17f090ef6007?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s29 바다 리조트 스파
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s29', '바다 리조트 스파', array['hotel_spa', 'hot_spring']::facility_category[], '바다가 보이는 노천 온천 리조트 스파', '032-0000-0029', null, '인천 중구 영종도 일대 (샘플)', 37.49, 126.495, null, null, true, true, false, 60, null, 50000, array['hot', 'outdoor', 'sauna']::text[], true, '해수 온천', '{}'::text[], false, array['restaurant', 'fitness', 'locker', 'wifi']::text[], 'not_allowed', 'not_allowed', 'allowed', true, null, '만 13세 이상', 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's29'), 0, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's29'), 1, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's29'), 2, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's29'), 3, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's29'), 4, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's29'), 5, '07:00', '22:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's29'), 6, '07:00', '22:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's29'), 'adult', 'all', '성인 (비투숙)', 50000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's29'), 'child', 'all', '아동 (비투숙)', 35000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's29'), 'https://images.unsplash.com/photo-1568729937315-2ef5ee9cf4f2?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's29'), 'https://images.unsplash.com/photo-1776763019081-dd0b07a19846?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's29'), 'https://images.unsplash.com/photo-1776763018829-ad685e621871?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's29'), 'https://images.unsplash.com/photo-1757940661240-f2e8d2ff93bf?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's29'), 'https://images.unsplash.com/photo-1761303506087-9788d0a98e87?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- s30 석모 해수온천
insert into facilities (slug, name, categories, summary, phone, website, address, lat, lng, nearest_station, station_walk_min, parking_available, parking_free, is_24h, last_entry_minutes, holiday_note, base_adult_price, bath_types, spring_water, water_type, sauna_rooms, has_private_bath, amenities, tattoo_policy, pet_policy, overnight_policy, gender_separated, mixed_bath, age_limit, data_source, prices_checked_at, hours_checked_at, last_verified_at, review_status, operating_status)
values ('s30', '석모 해수온천', array['hot_spring']::facility_category[], '바다를 보며 즐기는 해수 노천 온천, 월요일 휴무', '032-0000-0030', null, '인천 강화군 삼산면 일대 (샘플)', 37.695, 126.345, null, null, true, true, false, 60, '매주 월요일 휴무', 9000, array['hot', 'outdoor', 'foot']::text[], true, '해수 온천', '{}'::text[], false, array['restaurant', 'locker']::text[], 'unknown', 'not_allowed', 'not_allowed', true, null, null, 'sample', '2026-12-01', '2026-12-01', '2026-12-01', 'published', 'open');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's30'), 0, '07:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's30'), 2, '07:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's30'), 3, '07:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's30'), 4, '07:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's30'), 5, '07:00', '19:00');
insert into business_hours (facility_id, day_of_week, open_time, close_time) values ((select id from facilities where slug = 's30'), 6, '07:00', '19:00');
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's30'), 'adult', 'all', '성인', 9000, 0);
insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values ((select id from facilities where slug = 's30'), 'child', 'all', '아동', 6000, 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's30'), 'https://images.unsplash.com/photo-1604609165678-096d20fab1ad?auto=format&fit=crop&w=1200&q=70', 'exterior', true, '예시 사진 (Unsplash)', 0);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's30'), 'https://images.unsplash.com/photo-1603077864615-538e955d1ad1?auto=format&fit=crop&w=1200&q=70', 'bath', false, '예시 사진 (Unsplash)', 1);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's30'), 'https://images.unsplash.com/photo-1529290130-4ca3753253ae?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 2);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's30'), 'https://images.unsplash.com/photo-1712659604528-b179a3634560?auto=format&fit=crop&w=1200&q=70', 'lounge', false, '예시 사진 (Unsplash)', 3);
insert into photos (facility_id, url, tag, is_main, source, sort_order) values ((select id from facilities where slug = 's30'), 'https://images.unsplash.com/photo-1498654896293-37aacf113fd9?auto=format&fit=crop&w=1200&q=70', 'restaurant', false, '예시 사진 (Unsplash)', 4);

-- 개발용 역 (공공데이터를 넣으면 이 목록은 덮어써도 됨)
insert into stations (name, line, lat, lng) values ('서울역', '1호선', 37.5547, 126.9707) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('강남', '2호선', 37.4979, 127.0276) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('홍대입구', '2호선', 37.5572, 126.9245) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('잠실', '2호선', 37.5133, 127.1001) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('건대입구', '2호선', 37.5404, 127.0692) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('신림', '2호선', 37.4842, 126.9297) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('노원', '4호선', 37.6551, 127.0613) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('영등포', '1호선', 37.5156, 126.9073) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('왕십리', '2호선', 37.5612, 127.0371) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('용산', '1호선', 37.5298, 126.9648) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('종로3가', '1호선', 37.5714, 126.9918) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('수유', '4호선', 37.638, 127.0257) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('오목교', '5호선', 37.5245, 126.8751) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('사당', '2호선', 37.4765, 126.9816) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('천호', '5호선', 37.5387, 127.1236) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('여의도', '5호선', 37.5216, 126.9243) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('시청', '1호선', 37.5657, 126.977) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('수원', '1호선', 37.2659, 127) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('서현', '수인분당선', 37.385, 127.1233) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('정발산', '3호선', 37.6597, 126.7733) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('부천', '1호선', 37.484, 126.7827) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('범계', '4호선', 37.3897, 126.9507) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('의정부', '1호선', 37.7385, 127.0461) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('이천', '경강선', 37.2655, 127.4425) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('청평', '경춘선', 37.7353, 127.4265) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('부평', '1호선', 37.4895, 126.7245) on conflict (name, line) do nothing;
insert into stations (name, line, lat, lng) values ('센트럴파크', '인천1호선', 37.3925, 126.639) on conflict (name, line) do nothing;



-- =====================================================================
-- 003_admin.sql
-- =====================================================================
-- =====================================================================
-- 관리자 웹용 기능 (B2)
-- 사용법: 001_schema.sql 실행 후, SQL Editor 에 전체를 붙여넣고 Run.
--        다시 실행해도 안전함.
-- =====================================================================

-- ---------- 시설 저장 (등록·수정을 한 번에) ----------
-- 관리자 웹이 시설 1곳과 영업시간·휴무·요금·사진을 한 번에 저장한다.
-- 중간에 오류가 나면 전부 취소되어 반쯤 저장된 시설이 남지 않는다.
-- payload 모양: packages/shared/src/admin.ts 의 FacilitySavePayload
create or replace function save_facility(payload jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := coalesce(nullif(payload->>'id', '')::uuid, gen_random_uuid());
  r facilities;
begin
  if not is_admin() then
    raise exception '관리자만 저장할 수 있습니다' using errcode = '42501';
  end if;

  -- 자동 관리 칼럼은 기본값으로 채우고, 들어온 값으로 덮는다
  r := jsonb_populate_record(
    null::facilities,
    jsonb_build_object('created_at', now(), 'updated_at', now(), 'favorite_count', 0)
      || (payload->'facility')
      || jsonb_build_object('id', v_id)
  );

  insert into facilities values (r.*)
  on conflict (id) do update set
    slug = coalesce(excluded.slug, facilities.slug),
    name = excluded.name,
    categories = excluded.categories,
    summary = excluded.summary,
    phone = excluded.phone,
    website = excluded.website,
    address = excluded.address,
    lat = excluded.lat,
    lng = excluded.lng,
    nearest_station = excluded.nearest_station,
    station_walk_min = excluded.station_walk_min,
    parking_available = excluded.parking_available,
    parking_free = excluded.parking_free,
    is_24h = excluded.is_24h,
    last_entry_minutes = excluded.last_entry_minutes,
    holiday_note = excluded.holiday_note,
    base_adult_price = excluded.base_adult_price,
    bath_types = excluded.bath_types,
    spring_water = excluded.spring_water,
    water_type = excluded.water_type,
    sauna_rooms = excluded.sauna_rooms,
    has_private_bath = excluded.has_private_bath,
    amenities = excluded.amenities,
    tattoo_policy = excluded.tattoo_policy,
    pet_policy = excluded.pet_policy,
    overnight_policy = excluded.overnight_policy,
    gender_separated = excluded.gender_separated,
    mixed_bath = excluded.mixed_bath,
    age_limit = excluded.age_limit,
    data_source = excluded.data_source,
    prices_checked_at = excluded.prices_checked_at,
    hours_checked_at = excluded.hours_checked_at,
    last_verified_at = excluded.last_verified_at,
    review_status = excluded.review_status,
    operating_status = excluded.operating_status;

  -- 하위 항목은 지우고 다시 넣는다 (화면에서 보낸 목록이 정답)
  delete from business_hours where facility_id = v_id;
  insert into business_hours (facility_id, day_of_week, open_time, close_time)
  select v_id, x.day_of_week, x.open_time, x.close_time
  from jsonb_to_recordset(coalesce(payload->'business_hours', '[]'))
    as x(day_of_week smallint, open_time time, close_time time);

  delete from closures where facility_id = v_id;
  insert into closures (facility_id, start_date, end_date, reason)
  select v_id, x.start_date, x.end_date, x.reason
  from jsonb_to_recordset(coalesce(payload->'closures', '[]'))
    as x(start_date date, end_date date, reason text);

  delete from prices where facility_id = v_id;
  insert into prices (facility_id, audience, time_slot, label, amount, sort_order)
  select v_id, x.audience, x.time_slot, x.label, x.amount, x.sort_order
  from jsonb_to_recordset(coalesce(payload->'prices', '[]'))
    as x(audience text, time_slot text, label text, amount int, sort_order int);

  delete from photos where facility_id = v_id;
  insert into photos (facility_id, url, tag, is_main, sort_order)
  select v_id, x.url, x.tag, x.is_main, x.sort_order
  from jsonb_to_recordset(coalesce(payload->'photos', '[]'))
    as x(url text, tag text, is_main boolean, sort_order int);

  return v_id;
end $$;

grant execute on function save_facility(jsonb) to authenticated;

-- 관리자 웹에서 "내가 관리자인지" 확인할 때 쓴다.
-- 공개 조회 규칙과 함께 "관리자" 규칙도 검사되므로 로그인 안 한 사람(anon)도 실행할 수 있어야 한다 (항상 false)
grant execute on function is_admin() to anon, authenticated;

-- ---------- 테이블 사용 권한 ----------
-- 최근 Supabase 프로젝트는 새 테이블에 앱(anon·authenticated)의 권한을 자동으로 주지 않는다.
-- 여기서는 "어떤 동작을 할 수 있는가"만 열고, "어떤 행을 볼·쓸 수 있는가"는 001 의 접근 규칙(RLS)이 정한다.
-- 다시 실행해도 안전하다.
-- 로그인 안 한 사람: 공개 정보 읽기만
grant usage on schema public to anon, authenticated;
grant select on facilities, business_hours, closures, prices, photos, stations, notices to anon;
-- 로그인한 사람: 읽기·쓰기 동작 허용 (본인 찜·제보·문의, 관리자는 전체 — 실제 허용 범위는 RLS)
grant select, insert, update, delete on all tables in schema public to authenticated;
-- 역(stations)의 번호 자동 생성
grant usage, select on all sequences in schema public to authenticated;

-- ---------- 사진 저장소 ----------
-- 버킷 이름: facility-photos (누구나 사진을 볼 수 있고, 올리기·지우기는 관리자만)
insert into storage.buckets (id, name, public)
values ('facility-photos', 'facility-photos', true)
on conflict (id) do nothing;

drop policy if exists "시설 사진: 관리자 업로드" on storage.objects;
create policy "시설 사진: 관리자 업로드" on storage.objects for insert to authenticated
  with check (bucket_id = 'facility-photos' and public.is_admin());

drop policy if exists "시설 사진: 관리자 수정" on storage.objects;
create policy "시설 사진: 관리자 수정" on storage.objects for update to authenticated
  using (bucket_id = 'facility-photos' and public.is_admin());

drop policy if exists "시설 사진: 관리자 삭제" on storage.objects;
create policy "시설 사진: 관리자 삭제" on storage.objects for delete to authenticated
  using (bucket_id = 'facility-photos' and public.is_admin());

-- ---------- 첫 관리자 지정 (한 번만, 직접 실행) ----------
-- 1) 관리자 웹 로그인 화면에서 "처음이면 가입" 으로 이메일 가입
-- 2) 아래 줄의 이메일을 바꾸고, 줄 앞의 -- 를 지운 뒤 그 줄만 실행
-- insert into admins (user_id) select id from auth.users where email = 'you@example.com';


commit;
