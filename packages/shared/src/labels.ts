// 화면에 보이는 한국어 이름표와 카테고리 색상.

import type {
  Amenity,
  BathType,
  Category,
  Facility,
  PhotoTag,
  PolicyValue,
  SaunaRoom,
} from './types';

export const CATEGORIES: { key: Category; label: string; color: string }[] = [
  { key: 'jjimjilbang', label: '찜질방', color: '#E4572E' },
  { key: 'spa', label: '스파', color: '#2E86DE' },
  { key: 'hot_spring', label: '온천', color: '#D4A017' },
  { key: 'bathhouse', label: '동네 목욕탕', color: '#17A589' },
  { key: 'hotel_spa', label: '호텔·리조트 스파', color: '#8E44AD' },
  { key: 'private_bath', label: '가족탕·개별탕', color: '#E84393' },
];

export const CATEGORY_LABEL = Object.fromEntries(
  CATEGORIES.map((c) => [c.key, c.label]),
) as Record<Category, string>;

export const CATEGORY_COLOR = Object.fromEntries(
  CATEGORIES.map((c) => [c.key, c.color]),
) as Record<Category, string>;

export const BATH_TYPE_LABEL: Record<BathType, string> = {
  hot: '열탕',
  cold: '냉탕',
  outdoor: '노천탕',
  foot: '족욕',
  sauna: '사우나',
};

export const SAUNA_ROOM_LABEL: Record<SaunaRoom, string> = {
  bulhanjeungmak: '불한증막',
  salt: '소금방',
  ice: '얼음방',
  charcoal: '숯방',
  jade: '옥방',
  yellow_clay: '황토방',
};

export const AMENITY_LABEL: Record<Amenity, string> = {
  sleeping_room: '수면실',
  restaurant: '식당',
  massage: '마사지·때밀이',
  kids: '키즈존',
  fitness: '피트니스',
  locker: '락커',
  wifi: '와이파이',
  charcoal_kiln: '숯불가마',
};

export const POLICY_LABEL: Record<PolicyValue, string> = {
  allowed: '허용',
  not_allowed: '불가',
  unknown: '확인 필요',
};

export const PHOTO_TAGS: { key: PhotoTag; label: string }[] = [
  { key: 'exterior', label: '외관' },
  { key: 'bath', label: '탕' },
  { key: 'lounge', label: '휴게공간' },
  { key: 'restaurant', label: '식당' },
  { key: 'etc', label: '기타' },
];

export const WEEKDAY_LABEL = ['일', '월', '화', '수', '목', '금', '토'];

export function formatPrice(amount: number): string {
  // toLocaleString 은 기기마다 결과가 달라 직접 쉼표를 넣는다
  return `${String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}원`;
}

/**
 * 목록 카드에 보여 줄 대표 특징 (중요한 순서대로 최대 max 개).
 * 손님이 고를 때 가장 많이 따지는 것부터: 24시간 → 온천수 → 노천탕 → 불한증막 → 수면실 → 개별탕 → 무료 주차
 */
export function facilityHighlights(f: Facility, max = 3): string[] {
  const out: string[] = [];
  if (f.is24h) out.push('24시간');
  if (f.springWater) out.push('온천수');
  if (f.bathTypes.includes('outdoor')) out.push('노천탕');
  if (f.saunaRooms.includes('bulhanjeungmak')) out.push('불한증막');
  if (f.amenities.includes('sleeping_room')) out.push('수면실');
  if (f.hasPrivateBath) out.push('개별탕');
  if (f.parkingAvailable && f.parkingFree) out.push('무료 주차');
  return out.slice(0, max);
}
