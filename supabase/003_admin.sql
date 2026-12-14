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
