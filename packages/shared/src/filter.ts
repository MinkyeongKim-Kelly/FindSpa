// 필터·정렬 (기능정의서 7장)
// 규칙: 그룹끼리는 AND, 같은 그룹 안의 값끼리는 OR.

import { distanceMeters } from './geo';
import { isOpenNow } from './openStatus';
import type { Category, Facility, LatLng } from './types';

export type OpenFilter = 'all' | 'open_now' | '24h';
export type BathFilter = 'outdoor' | 'spring_water' | 'bulhanjeungmak' | 'salt' | 'sauna' | 'foot';
export type AmenityFilter = 'sleeping_room' | 'restaurant' | 'massage' | 'kids' | 'parking' | 'locker';
export type PolicyFilter = 'tattoo_ok' | 'gender_separated' | 'overnight_ok' | 'pet_ok';
export type SortKey = 'distance' | 'price' | 'popular' | 'recent';

export interface FilterState {
  categories: Category[];
  open: OpenFilter;
  /** 성인 기본 요금 범위. null 이면 제한 없음 */
  priceMin: number | null;
  priceMax: number | null;
  baths: BathFilter[];
  amenities: AmenityFilter[];
  policies: PolicyFilter[];
  /** 미터. null 이면 제한 없음 */
  maxDistance: number | null;
}

export const EMPTY_FILTER: FilterState = {
  categories: [],
  open: 'all',
  priceMin: null,
  priceMax: null,
  baths: [],
  amenities: [],
  policies: [],
  maxDistance: null,
};

export const OPEN_FILTER_OPTIONS: { key: OpenFilter; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'open_now', label: '영업 중' },
  { key: '24h', label: '24시간' },
];

/** 가격대 구간 (수집 데이터가 쌓이면 분포를 보고 조정) */
export const PRICE_OPTIONS: { label: string; min: number | null; max: number | null }[] = [
  { label: '전체', min: null, max: null },
  { label: '1만원 이하', min: null, max: 10000 },
  { label: '1~2만원', min: 10000, max: 20000 },
  { label: '2~4만원', min: 20000, max: 40000 },
  { label: '4만원 이상', min: 40000, max: null },
];

export const BATH_FILTER_OPTIONS: { key: BathFilter; label: string }[] = [
  { key: 'outdoor', label: '노천탕' },
  { key: 'spring_water', label: '온천수' },
  { key: 'bulhanjeungmak', label: '불한증막' },
  { key: 'salt', label: '소금방' },
  { key: 'sauna', label: '사우나' },
  { key: 'foot', label: '족욕' },
];

export const AMENITY_FILTER_OPTIONS: { key: AmenityFilter; label: string }[] = [
  { key: 'sleeping_room', label: '수면실' },
  { key: 'restaurant', label: '식당' },
  { key: 'massage', label: '마사지·때밀이' },
  { key: 'kids', label: '키즈존' },
  { key: 'parking', label: '주차' },
  { key: 'locker', label: '락커' },
];

export const POLICY_FILTER_OPTIONS: { key: PolicyFilter; label: string }[] = [
  { key: 'tattoo_ok', label: '문신 입장 가능' },
  { key: 'gender_separated', label: '남녀 구분' },
  { key: 'overnight_ok', label: '숙박 가능' },
  { key: 'pet_ok', label: '반려동물 가능' },
];

export const DISTANCE_OPTIONS: { label: string; meters: number | null }[] = [
  { label: '500m', meters: 500 },
  { label: '1km', meters: 1000 },
  { label: '3km', meters: 3000 },
  { label: '5km', meters: 5000 },
  { label: '제한 없음', meters: null },
];

export const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'distance', label: '거리순' },
  { key: 'price', label: '가격 낮은순' },
  { key: 'popular', label: '인기순' },
  { key: 'recent', label: '최근 갱신순' },
];

export interface FilterContext {
  /** 거리 계산 기준 위치 (현재 위치 또는 서울 시청) */
  origin: LatLng;
  now?: Date;
}

function matchBath(f: Facility, b: BathFilter): boolean {
  switch (b) {
    case 'outdoor':
      return f.bathTypes.includes('outdoor');
    case 'sauna':
      return f.bathTypes.includes('sauna');
    case 'foot':
      return f.bathTypes.includes('foot');
    case 'spring_water':
      return f.springWater;
    case 'bulhanjeungmak':
      return f.saunaRooms.includes('bulhanjeungmak');
    case 'salt':
      return f.saunaRooms.includes('salt');
  }
}

function matchAmenity(f: Facility, a: AmenityFilter): boolean {
  if (a === 'parking') return f.parkingAvailable === true;
  return f.amenities.includes(a);
}

function matchPolicy(f: Facility, p: PolicyFilter): boolean {
  switch (p) {
    case 'tattoo_ok':
      return f.tattooPolicy === 'allowed';
    case 'gender_separated':
      return f.genderSeparated === true;
    case 'overnight_ok':
      return f.overnightPolicy === 'allowed';
    case 'pet_ok':
      return f.petPolicy === 'allowed';
  }
}

export function matchesFilter(f: Facility, filter: FilterState, ctx: FilterContext): boolean {
  if (filter.categories.length && !filter.categories.some((c) => f.categories.includes(c))) {
    return false;
  }
  if (filter.open === '24h' && !f.is24h) return false;
  if (filter.open === 'open_now' && !isOpenNow(f, ctx.now)) return false;
  if (filter.priceMin !== null && f.baseAdultPrice < filter.priceMin) return false;
  if (filter.priceMax !== null && f.baseAdultPrice > filter.priceMax) return false;
  if (filter.baths.length && !filter.baths.some((b) => matchBath(f, b))) return false;
  if (filter.amenities.length && !filter.amenities.some((a) => matchAmenity(f, a))) return false;
  if (filter.policies.length && !filter.policies.some((p) => matchPolicy(f, p))) return false;
  if (filter.maxDistance !== null && distanceMeters(ctx.origin, f) > filter.maxDistance) {
    return false;
  }
  return true;
}

export function applyFilter(list: Facility[], filter: FilterState, ctx: FilterContext): Facility[] {
  return list.filter((f) => matchesFilter(f, filter, ctx));
}

export function sortFacilities(list: Facility[], sort: SortKey, origin: LatLng): Facility[] {
  const copy = [...list];
  const dist = (f: Facility) => distanceMeters(origin, f);
  switch (sort) {
    case 'distance':
      return copy.sort((a, b) => dist(a) - dist(b));
    case 'price':
      return copy.sort((a, b) => a.baseAdultPrice - b.baseAdultPrice || dist(a) - dist(b));
    case 'popular':
      return copy.sort((a, b) => b.favoriteCount - a.favoriteCount || dist(a) - dist(b));
    case 'recent':
      return copy.sort((a, b) =>
        (b.lastVerifiedAt ?? '').localeCompare(a.lastVerifiedAt ?? '') || dist(a) - dist(b),
      );
  }
}

// ---------- 필터 그룹 단위 도구 (개수 표시, 0건 시 해제 제안) ----------

export type FilterGroup =
  | 'categories'
  | 'open'
  | 'price'
  | 'baths'
  | 'amenities'
  | 'policies'
  | 'distance';

export const FILTER_GROUP_LABEL: Record<FilterGroup, string> = {
  categories: '시설 유형',
  open: '영업 상태',
  price: '가격대',
  baths: '탕·시설',
  amenities: '편의시설',
  policies: '이용 정책',
  distance: '거리',
};

export function activeGroups(filter: FilterState): FilterGroup[] {
  const groups: FilterGroup[] = [];
  if (filter.categories.length) groups.push('categories');
  if (filter.open !== 'all') groups.push('open');
  if (filter.priceMin !== null || filter.priceMax !== null) groups.push('price');
  if (filter.baths.length) groups.push('baths');
  if (filter.amenities.length) groups.push('amenities');
  if (filter.policies.length) groups.push('policies');
  if (filter.maxDistance !== null) groups.push('distance');
  return groups;
}

/** 필터 버튼에 표시할 적용 개수 (선택한 값 개수 기준) */
export function countActiveFilters(filter: FilterState): number {
  return (
    filter.categories.length +
    (filter.open !== 'all' ? 1 : 0) +
    (filter.priceMin !== null || filter.priceMax !== null ? 1 : 0) +
    filter.baths.length +
    filter.amenities.length +
    filter.policies.length +
    (filter.maxDistance !== null ? 1 : 0)
  );
}

export function clearGroup(filter: FilterState, group: FilterGroup): FilterState {
  switch (group) {
    case 'categories':
      return { ...filter, categories: [] };
    case 'open':
      return { ...filter, open: 'all' };
    case 'price':
      return { ...filter, priceMin: null, priceMax: null };
    case 'baths':
      return { ...filter, baths: [] };
    case 'amenities':
      return { ...filter, amenities: [] };
    case 'policies':
      return { ...filter, policies: [] };
    case 'distance':
      return { ...filter, maxDistance: null };
  }
}

export interface RelaxSuggestion {
  group: FilterGroup;
  label: string;
  /** 이 그룹을 해제하면 나오는 결과 수 */
  count: number;
}

/** 결과가 0건일 때 "이 조건을 빼면 N곳" 제안 (결과가 많은 순) */
export function suggestRelaxations(
  list: Facility[],
  filter: FilterState,
  ctx: FilterContext,
): RelaxSuggestion[] {
  return activeGroups(filter)
    .map((group) => ({
      group,
      label: FILTER_GROUP_LABEL[group],
      count: applyFilter(list, clearGroup(filter, group), ctx).length,
    }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);
}

export function toggleInList<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}
