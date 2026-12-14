// Supabase(DB)에서 받은 행을 앱이 쓰는 Facility 형태로 바꾼다.
// 앱과 관리자 웹이 같은 변환을 쓰도록 여기 한 곳에만 둔다.
// DB 스키마: supabase/001_schema.sql

import { rowToNotice, type Notice, type NoticeRow } from './ops';
import type {
  Amenity,
  BathType,
  Category,
  DayHours,
  Facility,
  OperatingStatus,
  Photo,
  PhotoTag,
  PolicyValue,
  PriceItem,
  ReviewStatus,
  SaunaRoom,
  Station,
} from './types';

/**
 * 시설 조회에 쓰는 select 문 (Supabase REST / supabase-js 공통).
 * 하위 테이블(영업시간·휴무·요금·사진)을 한 번에 같이 가져온다.
 */
export const FACILITY_SELECT =
  '*,business_hours(day_of_week,open_time,close_time),closures(start_date,end_date,reason),prices(audience,time_slot,label,amount,sort_order),photos(url,tag,is_main,sort_order)';

export const STATION_SELECT = 'name,line,lat,lng';

export interface BusinessHoursRow {
  day_of_week: number;
  open_time: string;
  close_time: string;
}

export interface ClosureRow {
  start_date: string;
  end_date: string;
  reason: string | null;
}

export interface PriceRow {
  audience: string;
  time_slot: string;
  label: string;
  amount: number;
  sort_order: number;
}

export interface PhotoRow {
  url: string;
  tag: string;
  is_main: boolean;
  sort_order: number;
}

/** facilities 테이블 한 행 + 하위 테이블 (FACILITY_SELECT 결과) */
export interface FacilityRow {
  id: string;
  slug: string | null;
  name: string;
  categories: string[];
  summary: string | null;
  phone: string | null;
  website: string | null;
  address: string;
  lat: number;
  lng: number;
  nearest_station: string | null;
  station_walk_min: number | null;
  parking_available: boolean | null;
  parking_free: boolean | null;
  is_24h: boolean;
  last_entry_minutes: number | null;
  holiday_note: string | null;
  base_adult_price: number;
  bath_types: string[];
  spring_water: boolean;
  water_type: string | null;
  sauna_rooms: string[];
  has_private_bath: boolean;
  amenities: string[];
  tattoo_policy: string;
  pet_policy: string;
  overnight_policy: string;
  gender_separated: boolean | null;
  mixed_bath: boolean | null;
  age_limit: string | null;
  data_source: string;
  prices_checked_at: string | null;
  hours_checked_at: string | null;
  last_verified_at: string | null;
  review_status: string;
  operating_status: string;
  favorite_count: number;
  business_hours: BusinessHoursRow[];
  closures: ClosureRow[];
  prices: PriceRow[];
  photos: PhotoRow[];
}

/** DB의 time 값("05:30:00")을 "05:30"으로 */
export function toHHMM(time: string): string {
  return time.slice(0, 5);
}

/** DB의 date/timestamp 값을 "YYYY-MM-DD"로 (null 은 그대로) */
function toDate(value: string | null): string | null {
  return value ? value.slice(0, 10) : null;
}

/** 요일별 행을 7칸 배열로. 행이 없는 요일은 정기 휴무(null) */
export function toWeeklyHours(rows: BusinessHoursRow[]): (DayHours | null)[] {
  const week: (DayHours | null)[] = Array.from({ length: 7 }, () => null);
  for (const r of rows) {
    week[r.day_of_week] = { open: toHHMM(r.open_time), close: toHHMM(r.close_time) };
  }
  return week;
}

const bySortOrder = <T extends { sort_order: number }>(a: T, b: T) => a.sort_order - b.sort_order;

export function rowToFacility(row: FacilityRow): Facility {
  const prices: PriceItem[] = [...(row.prices ?? [])].sort(bySortOrder).map((p) => ({
    audience: p.audience as PriceItem['audience'],
    slot: p.time_slot as PriceItem['slot'],
    label: p.label,
    amount: p.amount,
  }));
  const photos: Photo[] = [...(row.photos ?? [])].sort(bySortOrder).map((p) => ({
    url: p.url,
    tag: p.tag as PhotoTag,
    isMain: p.is_main,
  }));

  return {
    id: row.id,
    name: row.name,
    categories: row.categories as Category[],
    summary: row.summary,
    phone: row.phone,
    website: row.website,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    nearestStation: row.nearest_station,
    stationWalkMin: row.station_walk_min,
    parkingAvailable: row.parking_available,
    parkingFree: row.parking_free,
    is24h: row.is_24h,
    weeklyHours: toWeeklyHours(row.business_hours ?? []),
    lastEntryMinutes: row.last_entry_minutes,
    holidayNote: row.holiday_note,
    closures: (row.closures ?? [])
      .map((c) => ({ start: c.start_date, end: c.end_date, reason: c.reason }))
      .sort((a, b) => a.start.localeCompare(b.start)),
    baseAdultPrice: row.base_adult_price,
    prices,
    bathTypes: row.bath_types as BathType[],
    springWater: row.spring_water,
    waterType: row.water_type,
    saunaRooms: row.sauna_rooms as SaunaRoom[],
    hasPrivateBath: row.has_private_bath,
    amenities: row.amenities as Amenity[],
    tattooPolicy: row.tattoo_policy as PolicyValue,
    petPolicy: row.pet_policy as PolicyValue,
    overnightPolicy: row.overnight_policy as PolicyValue,
    genderSeparated: row.gender_separated,
    mixedBath: row.mixed_bath,
    ageLimit: row.age_limit,
    photos,
    dataSource: row.data_source,
    pricesCheckedAt: toDate(row.prices_checked_at),
    hoursCheckedAt: toDate(row.hours_checked_at),
    lastVerifiedAt: toDate(row.last_verified_at),
    reviewStatus: row.review_status as ReviewStatus,
    operatingStatus: row.operating_status as OperatingStatus,
    favoriteCount: row.favorite_count,
  };
}

export interface StationRow {
  name: string;
  line: string | null;
  lat: number;
  lng: number;
}

export function rowToStation(row: StationRow): Station {
  return { name: row.name, line: row.line, lat: row.lat, lng: row.lng };
}

// ---------- Supabase REST 조회 ----------
// 읽기만 하는 단계라 별도 라이브러리 없이 fetch 로 부른다.
// 로그인(D 단계)을 붙일 때 supabase-js 로 바꾼다.

export interface SupabaseConfig {
  url: string;
  /** publishable(anon) 키. 앱에 들어가도 되는 공개용 키만 쓴다 */
  key: string;
}

async function restGet<T>(cfg: SupabaseConfig, path: string): Promise<T> {
  const res = await fetch(`${cfg.url.replace(/\/$/, '')}/rest/v1/${path}`, {
    headers: { apikey: cfg.key, Accept: 'application/json' },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Supabase ${res.status}: ${body.slice(0, 200)}`);
  }
  return (await res.json()) as T;
}

/** 이용자에게 보이는 시설 전체. 노출·폐업 여부는 DB 접근 규칙(RLS)이 거른다 */
export async function fetchFacilities(cfg: SupabaseConfig): Promise<Facility[]> {
  const rows = await restGet<FacilityRow[]>(
    cfg,
    `facilities?select=${encodeURIComponent(FACILITY_SELECT)}&order=name`,
  );
  return rows.map(rowToFacility);
}

export async function fetchStations(cfg: SupabaseConfig): Promise<Station[]> {
  const rows = await restGet<StationRow[]>(cfg, `stations?select=${STATION_SELECT}&order=name`);
  return rows.map(rowToStation);
}

/** 게시된 공지. 공지는 공개 데이터라 로그인 없이 읽는다 (DB 접근 규칙이 게시된 것만 보여 줌) */
export async function fetchNotices(cfg: SupabaseConfig): Promise<Notice[]> {
  const rows = await restGet<NoticeRow[]>(cfg, 'notices?select=*&is_published=eq.true&order=published_at.desc');
  return rows.map(rowToNotice);
}
