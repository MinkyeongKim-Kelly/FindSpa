// 개발용 샘플 데이터(data/sample-facilities.json)를 Facility 형태로 바꾼다.
// 키 없이 앱을 돌릴 때(오프라인 모드)와 DB 시드 SQL 생성에 함께 쓴다.

import facilitiesJson from '../../../data/sample-facilities.json';
import stationsJson from '../../../data/sample-stations.json';
import { sampleStockPhotos, stableHash } from './stock-photos';
import type {
  Amenity,
  BathType,
  Category,
  Closure,
  DayHours,
  Facility,
  Photo,
  PhotoTag,
  PolicyValue,
  PriceItem,
  ReviewStatus,
  OperatingStatus,
  SaunaRoom,
  Station,
} from './types';

export interface RawSampleFacility {
  slug: string;
  name: string;
  categories: string[];
  summary?: string;
  phone?: string;
  website?: string;
  address: string;
  lat: number;
  lng: number;
  nearestStation?: string;
  stationWalkMin?: number;
  parkingAvailable?: boolean;
  parkingFree?: boolean;
  is24h: boolean;
  hours?: {
    open: string;
    close: string;
    closedDays?: number[];
    weekend?: { open: string; close: string };
  };
  lastEntryMinutes?: number;
  holidayNote?: string;
  closures?: { start: string; end: string; reason?: string }[];
  baseAdultPrice: number;
  prices: { audience: string; slot: string; label: string; amount: number }[];
  bathTypes?: string[];
  springWater?: boolean;
  waterType?: string;
  saunaRooms?: string[];
  hasPrivateBath?: boolean;
  amenities?: string[];
  tattoo?: string;
  pet?: string;
  overnight?: string;
  genderSeparated?: boolean;
  mixedBath?: boolean;
  ageLimit?: string;
  reviewStatus?: string;
  operatingStatus?: string;
}

/** 사진이 아직 없을 때 쓰는 자리표시. 앱은 이 주소를 보면 예시 사진(stock-photos.ts)으로 바꿔 보여 준다 */
export const PLACEHOLDER_PREFIX = 'placeholder:';
const PLACEHOLDER_TAGS: PhotoTag[] = ['exterior', 'bath', 'lounge', 'restaurant'];

export function placeholderPhotos(): Photo[] {
  return PLACEHOLDER_TAGS.map((tag, i) => ({
    url: `${PLACEHOLDER_PREFIX}${tag}`,
    tag,
    isMain: i === 0,
  }));
}

/** 시작·마감·휴무 요일 정보를 요일별 7칸 배열로 펼친다 (0=일) */
export function expandWeeklyHours(raw: RawSampleFacility): (DayHours | null)[] {
  if (raw.is24h || !raw.hours) {
    return Array.from({ length: 7 }, () => ({ open: '00:00', close: '00:00' }));
  }
  const { open, close, closedDays = [], weekend } = raw.hours;
  return Array.from({ length: 7 }, (_, day) => {
    if (closedDays.includes(day)) return null;
    if (weekend && (day === 0 || day === 6)) return { ...weekend };
    return { open, close };
  });
}

/** index: 샘플 목록에서 몇 번째인지 (예시 사진을 고르는 데 씀) */
export function toFacility(raw: RawSampleFacility, checkedAt: string, index: number = stableHash(raw.slug)): Facility {
  return {
    id: raw.slug,
    name: raw.name,
    categories: raw.categories as Category[],
    summary: raw.summary ?? null,
    phone: raw.phone ?? null,
    website: raw.website ?? null,
    address: raw.address,
    lat: raw.lat,
    lng: raw.lng,
    nearestStation: raw.nearestStation ?? null,
    stationWalkMin: raw.stationWalkMin ?? null,
    parkingAvailable: raw.parkingAvailable ?? null,
    parkingFree: raw.parkingFree ?? null,
    is24h: raw.is24h,
    weeklyHours: expandWeeklyHours(raw),
    lastEntryMinutes: raw.lastEntryMinutes ?? null,
    holidayNote: raw.holidayNote ?? null,
    closures: (raw.closures ?? []) as Closure[],
    baseAdultPrice: raw.baseAdultPrice,
    prices: raw.prices as PriceItem[],
    bathTypes: (raw.bathTypes ?? []) as BathType[],
    springWater: raw.springWater ?? false,
    waterType: raw.waterType ?? null,
    saunaRooms: (raw.saunaRooms ?? []) as SaunaRoom[],
    hasPrivateBath: raw.hasPrivateBath ?? false,
    amenities: (raw.amenities ?? []) as Amenity[],
    tattooPolicy: (raw.tattoo ?? 'unknown') as PolicyValue,
    petPolicy: (raw.pet ?? 'unknown') as PolicyValue,
    overnightPolicy: (raw.overnight ?? 'unknown') as PolicyValue,
    genderSeparated: raw.genderSeparated ?? null,
    mixedBath: raw.mixedBath ?? null,
    ageLimit: raw.ageLimit ?? null,
    photos: sampleStockPhotos(index),
    dataSource: 'sample',
    pricesCheckedAt: checkedAt,
    hoursCheckedAt: checkedAt,
    lastVerifiedAt: checkedAt,
    reviewStatus: (raw.reviewStatus ?? 'published') as ReviewStatus,
    operatingStatus: (raw.operatingStatus ?? 'open') as OperatingStatus,
    favoriteCount: 0,
  };
}

export const RAW_SAMPLE_FACILITIES = facilitiesJson.facilities as RawSampleFacility[];
export const SAMPLE_CHECKED_AT = facilitiesJson.checkedAt;

/** 샘플 전체 (초안 포함) */
export const ALL_SAMPLE_FACILITIES: Facility[] = RAW_SAMPLE_FACILITIES.map((r, i) =>
  toFacility(r, SAMPLE_CHECKED_AT, i),
);

/** 이용자에게 보이는 시설만 (노출 상태 + 폐업 아님). DB 접근 규칙과 같은 기준 */
export function isPubliclyVisible(f: Facility): boolean {
  return f.reviewStatus === 'published' && f.operatingStatus !== 'closed_permanently';
}

export const SAMPLE_FACILITIES: Facility[] = ALL_SAMPLE_FACILITIES.filter(isPubliclyVisible);

export const SAMPLE_STATIONS: Station[] = stationsJson.stations;
