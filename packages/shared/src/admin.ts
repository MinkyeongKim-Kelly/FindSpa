// 관리자 웹에서 쓰는 로직: 상태 이름표, 입력 검증, DB 저장용 변환.
// 기준: 기능정의서 6장(필수 항목), 8장(검수 상태)

import type { FacilityRow } from './db';
import type { Facility, OperatingStatus, ReviewStatus } from './types';
import { isStockPhotoUrl, resizeStockUrl, STOCK_THUMB_WIDTH } from './stock-photos';

export const REVIEW_STATUS_LABEL: Record<ReviewStatus, string> = {
  draft: '초안',
  reviewed: '검수 완료',
  published: '노출',
};

export const OPERATING_STATUS_LABEL: Record<OperatingStatus, string> = {
  open: '영업',
  temporarily_closed: '휴업',
  closed_permanently: '폐업',
};

export const PRICE_AUDIENCE_LABEL: Record<Facility['prices'][number]['audience'], string> = {
  adult: '성인',
  child: '아동',
  senior: '경로',
  extra: '추가 요금',
};

export const PRICE_SLOT_LABEL: Record<Facility['prices'][number]['slot'], string> = {
  all: '전체',
  day: '주간',
  night: '야간',
  weekend: '주말',
};

/** 새 시설 입력을 시작할 때 쓰는 빈 값 */
export function emptyFacility(): Facility {
  return {
    id: '',
    name: '',
    categories: [],
    summary: null,
    phone: null,
    website: null,
    address: '',
    lat: 0,
    lng: 0,
    nearestStation: null,
    stationWalkMin: null,
    parkingAvailable: null,
    parkingFree: null,
    is24h: false,
    weeklyHours: Array.from({ length: 7 }, () => ({ open: '06:00', close: '22:00' })),
    lastEntryMinutes: null,
    holidayNote: null,
    closures: [],
    baseAdultPrice: 0,
    prices: [],
    bathTypes: [],
    springWater: false,
    waterType: null,
    saunaRooms: [],
    hasPrivateBath: false,
    amenities: [],
    tattooPolicy: 'unknown',
    petPolicy: 'unknown',
    overnightPolicy: 'unknown',
    genderSeparated: null,
    mixedBath: null,
    ageLimit: null,
    photos: [],
    dataSource: 'manual',
    pricesCheckedAt: null,
    hoursCheckedAt: null,
    lastVerifiedAt: null,
    reviewStatus: 'draft',
    operatingStatus: 'open',
    favoriteCount: 0,
  };
}

// ---------- 입력 검증 ----------

export interface FieldIssue {
  field: string;
  message: string;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 수도권 우선이지만 전국 확장을 막지 않도록 한국 영역 전체를 허용 (DB 제약과 같은 범위) */
export function isValidKoreaCoord(lat: number, lng: number): boolean {
  return lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132;
}

/** 저장을 막는 오류. 빈 배열이면 저장 가능 */
export function validateFacility(f: Facility): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const add = (field: string, message: string) => issues.push({ field, message });

  if (!f.name.trim()) add('name', '시설명을 입력하세요');
  if (f.categories.length === 0) add('categories', '카테고리를 하나 이상 고르세요');
  if (!f.address.trim()) add('address', '주소를 입력하세요');
  if (!Number.isFinite(f.lat) || !Number.isFinite(f.lng) || !isValidKoreaCoord(f.lat, f.lng)) {
    add('lat', '좌표(위도·경도)가 한국 범위가 아닙니다');
  }
  if (!Number.isInteger(f.baseAdultPrice) || f.baseAdultPrice < 0) {
    add('baseAdultPrice', '성인 기본 요금은 0 이상의 정수로 입력하세요');
  }
  if (f.stationWalkMin != null && (!Number.isInteger(f.stationWalkMin) || f.stationWalkMin < 0)) {
    add('stationWalkMin', '역 도보 시간은 0 이상의 분으로 입력하세요');
  }
  if (f.lastEntryMinutes != null && (!Number.isInteger(f.lastEntryMinutes) || f.lastEntryMinutes < 0)) {
    add('lastEntryMinutes', '입장 마감은 0 이상의 분으로 입력하세요');
  }

  if (f.weeklyHours.length !== 7) add('weeklyHours', '요일별 영업시간이 7개여야 합니다');
  if (!f.is24h) {
    if (f.weeklyHours.every((h) => h === null)) add('weeklyHours', '영업하는 요일이 하루 이상 있어야 합니다');
    f.weeklyHours.forEach((h, day) => {
      if (h && (!TIME_RE.test(h.open) || !TIME_RE.test(h.close))) {
        add(`weeklyHours.${day}`, '영업시간은 HH:MM 형식(예: 05:30)으로 입력하세요');
      }
    });
  }

  f.closures.forEach((c, i) => {
    if (!DATE_RE.test(c.start) || !DATE_RE.test(c.end)) {
      add(`closures.${i}`, '임시 휴무 날짜는 YYYY-MM-DD 형식으로 입력하세요');
    } else if (c.end < c.start) {
      add(`closures.${i}`, '임시 휴무 종료일이 시작일보다 빠릅니다');
    }
  });

  f.prices.forEach((p, i) => {
    if (!p.label.trim()) add(`prices.${i}`, '요금 이름을 입력하세요 (예: 성인 주간)');
    if (!Number.isInteger(p.amount) || p.amount < 0) add(`prices.${i}`, '요금은 0 이상의 정수로 입력하세요');
  });

  f.photos.forEach((p, i) => {
    if (!p.url.trim()) add(`photos.${i}`, '사진 주소가 비어 있습니다');
  });
  if (f.photos.filter((p) => p.isMain).length > 1) add('photos', '대표 사진은 1장만 고를 수 있습니다');

  return issues;
}

/**
 * '노출'로 바꾸기 전에 확인할 것. 저장은 되지만 이용자에게 보이기엔 부족한 항목.
 * 기능정의서 6장: 필수 = 시설명·카테고리·주소·좌표·영업시간·성인 기본 요금·대표 사진
 */
export function publishWarnings(f: Facility): string[] {
  const w: string[] = [];
  if (!f.photos.some((p) => p.isMain)) w.push('대표 사진이 없습니다');
  if (f.prices.length === 0) w.push('요금표가 비어 있습니다');
  if (!f.pricesCheckedAt) w.push('요금 확인일이 없습니다');
  if (!f.hoursCheckedAt) w.push('영업시간 확인일이 없습니다');
  if (f.operatingStatus === 'closed_permanently') w.push('폐업 시설은 노출해도 앱에 보이지 않습니다');
  return w;
}

// ---------- DB 저장용 변환 (rowToFacility 의 반대) ----------

/** facilities 테이블에 쓰는 값 (자동 관리 칼럼 제외) */
export type FacilityWriteRow = Omit<
  FacilityRow,
  'id' | 'business_hours' | 'closures' | 'prices' | 'photos' | 'favorite_count'
>;

/** supabase/003_admin.sql 의 save_facility(payload) 에 넘기는 값 */
export interface FacilitySavePayload {
  /** 비어 있으면 새로 등록 */
  id: string | null;
  facility: FacilityWriteRow;
  business_hours: FacilityRow['business_hours'];
  closures: FacilityRow['closures'];
  prices: FacilityRow['prices'];
  photos: FacilityRow['photos'];
}

const blankToNull = (v: string | null | undefined) => (v == null || v.trim() === '' ? null : v.trim());

export function facilityToSavePayload(f: Facility, slug: string | null = null): FacilitySavePayload {
  return {
    id: f.id ? f.id : null,
    facility: {
      slug,
      name: f.name.trim(),
      categories: f.categories,
      summary: blankToNull(f.summary),
      phone: blankToNull(f.phone),
      website: blankToNull(f.website),
      address: f.address.trim(),
      lat: f.lat,
      lng: f.lng,
      nearest_station: blankToNull(f.nearestStation),
      station_walk_min: f.stationWalkMin ?? null,
      parking_available: f.parkingAvailable ?? null,
      parking_free: f.parkingFree ?? null,
      is_24h: f.is24h,
      last_entry_minutes: f.lastEntryMinutes ?? null,
      holiday_note: blankToNull(f.holidayNote),
      base_adult_price: f.baseAdultPrice,
      bath_types: f.bathTypes,
      spring_water: f.springWater,
      water_type: blankToNull(f.waterType),
      sauna_rooms: f.saunaRooms,
      has_private_bath: f.hasPrivateBath,
      amenities: f.amenities,
      tattoo_policy: f.tattooPolicy,
      pet_policy: f.petPolicy,
      overnight_policy: f.overnightPolicy,
      gender_separated: f.genderSeparated ?? null,
      mixed_bath: f.mixedBath ?? null,
      age_limit: blankToNull(f.ageLimit),
      data_source: f.dataSource,
      prices_checked_at: f.pricesCheckedAt ?? null,
      hours_checked_at: f.hoursCheckedAt ?? null,
      last_verified_at: f.lastVerifiedAt ?? null,
      review_status: f.reviewStatus,
      operating_status: f.operatingStatus,
    },
    // 24시간 시설은 모든 요일을 00:00~00:00 으로 저장 (샘플 시드와 같은 규칙)
    business_hours: (f.is24h
      ? Array.from({ length: 7 }, () => ({ open: '00:00', close: '00:00' }))
      : f.weeklyHours
    ).flatMap((h, day) => (h ? [{ day_of_week: day, open_time: h.open, close_time: h.close }] : [])),
    closures: f.closures.map((c) => ({ start_date: c.start, end_date: c.end, reason: blankToNull(c.reason) })),
    prices: f.prices.map((p, i) => ({
      audience: p.audience,
      time_slot: p.slot,
      label: p.label.trim(),
      amount: p.amount,
      sort_order: i,
    })),
    photos: f.photos.map((p, i) => ({ url: p.url, tag: p.tag, is_main: p.isMain, sort_order: i })),
  };
}

// ---------- 사진 파일 정리 ----------

/** 관리자 웹이 사진을 올리는 Supabase 저장소 버킷 (supabase/003_admin.sql) */
export const PHOTO_BUCKET = 'facility-photos';

/**
 * 공개 사진 주소에서 저장소 안의 파일 경로를 꺼낸다.
 * 우리 저장소에 올린 사진이 아니면(외부 주소·샘플 자리표시) null — 지우면 안 되는 파일.
 */
export function storagePathFromUrl(url: string, bucket: string = PHOTO_BUCKET): string | null {
  const marker = `/storage/v1/object/public/${bucket}/`;
  const at = url.indexOf(marker);
  if (at < 0) return null;
  const path = decodeURIComponent(url.slice(at + marker.length).split(/[?#]/)[0]);
  return path || null;
}

/**
 * 저장 후 지워도 되는 사진 파일 경로.
 * - before: 저장 전 DB에 있던 사진 주소
 * - after: 이번에 저장한 사진 주소
 * - uploaded: 이번 편집 중에 새로 올린 사진 주소 (올렸다가 빼면 DB에 한 번도 안 들어간 파일이 남음)
 */
export function photoFilesToDelete(before: string[], after: string[], uploaded: string[] = []): string[] {
  const keep = new Set(after);
  const gone = [...before, ...uploaded].filter((u) => !keep.has(u));
  return withThumbnails(gone.map((u) => storagePathFromUrl(u)).filter((p): p is string => !!p));
}

// ── 목록용 작은 사진 (썸네일) ─────────────────────────────────
// 관리자 웹이 사진을 올릴 때 같은 이름에 ".thumb" 를 붙인 작은 사진도 함께 올린다.
//   2026-12/abc.jpg → 2026-12/abc.thumb.jpg
// 앱 목록은 작은 사진을 쓰고, 없으면(예전에 올린 사진·실패) 원본으로 대신한다.
// Supabase 무료 요금제에는 사진 크기 자동 변환이 없어서 이렇게 한다.

/** 목록 카드용 작은 사진의 긴 변 (px). 카드 사진이 96pt 라 고해상도 화면 3배를 생각해 넉넉히 */
export const THUMBNAIL_SIZE = 400;
const THUMB_SUFFIX = '.thumb.jpg';

/** 원본 파일 경로 → 작은 사진 경로. 이미 작은 사진이거나 jpg 가 아니면 null */
export function thumbnailPath(path: string): string | null {
  if (path.endsWith(THUMB_SUFFIX) || !/\.jpe?g$/i.test(path)) return null;
  return path.replace(/\.jpe?g$/i, THUMB_SUFFIX);
}

/** 원본 사진 주소 → 작은 사진 주소. 우리 저장소 사진이 아니면 null (원본을 그대로 씀) */
export function thumbnailUrl(url: string, bucket: string = PHOTO_BUCKET): string | null {
  // 예시 사진(Unsplash)은 주소의 폭 값만 줄이면 작은 사진이 된다
  if (isStockPhotoUrl(url)) return resizeStockUrl(url, STOCK_THUMB_WIDTH);
  if (!storagePathFromUrl(url, bucket)) return null;
  const [base, rest] = url.split(/(?=[?#])/);
  const thumb = thumbnailPath(base);
  return thumb ? thumb + (rest ?? '') : null;
}

/** 지울 파일 경로에 짝이 되는 작은 사진 경로도 더한다 (없는 파일을 지우라고 해도 저장소는 오류 없이 넘어감) */
export function withThumbnails(paths: string[]): string[] {
  const all = paths.flatMap((p) => {
    const t = thumbnailPath(p);
    return t ? [p, t] : [p];
  });
  return [...new Set(all)];
}
