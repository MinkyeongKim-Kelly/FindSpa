// 주소 → 좌표 변환 (네이버 클라우드 Maps Geocoding).
// 실제 호출은 관리자 웹의 서버 라우트(apps/admin/src/app/api/geocode)에서만 한다.
// Client Secret 이 브라우저로 나가지 않게 하기 위해서다.

import { isValidKoreaCoord } from './admin';

export const NAVER_GEOCODE_URL = 'https://maps.apigw.ntruss.com/map-geocode/v2/geocode';

export interface GeocodeCandidate {
  roadAddress: string;
  jibunAddress: string;
  lat: number;
  lng: number;
}

interface NaverAddress {
  roadAddress?: string;
  jibunAddress?: string;
  /** 경도 (문자열) */
  x?: string;
  /** 위도 (문자열) */
  y?: string;
}

/** 네이버 응답에서 쓸 수 있는 후보만 꺼낸다. 형식이 이상하면 빈 배열 */
export function parseNaverGeocode(json: unknown): GeocodeCandidate[] {
  const addresses = (json as { addresses?: NaverAddress[] } | null)?.addresses;
  if (!Array.isArray(addresses)) return [];
  const out: GeocodeCandidate[] = [];
  for (const a of addresses) {
    const lat = Number(a.y);
    const lng = Number(a.x);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !isValidKoreaCoord(lat, lng)) continue;
    out.push({ roadAddress: a.roadAddress ?? '', jibunAddress: a.jibunAddress ?? '', lat, lng });
  }
  return out;
}
