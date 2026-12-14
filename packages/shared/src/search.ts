// 키워드 검색과 자동완성 (기능정의서 F-04): 시설명·지역명·역 이름

import type { Facility, LatLng, Station } from './types';

export type Suggestion =
  | { type: 'facility'; id: string; label: string; sub: string }
  | { type: 'region'; label: string }
  | { type: 'station'; label: string; sub: string; position: LatLng };

export function normalize(s: string): string {
  return s.replace(/\s+/g, '').toLowerCase();
}

/** "강남역" 과 "강남" 을 같게 본다 */
function stationKey(name: string): string {
  const n = normalize(name);
  return n.length > 2 && n.endsWith('역') ? n.slice(0, -1) : n;
}

/** 주소에서 지역 이름 뽑기: "서울 마포구 연남동 ..." → ["서울 마포구", "마포구", "연남동"] */
export function regionsOf(address: string): string[] {
  const tokens = address.split(/\s+/);
  const out: string[] = [];
  if (tokens.length >= 2) out.push(`${tokens[0]} ${tokens[1]}`, tokens[1]);
  for (const t of tokens.slice(2, 4)) {
    if (/(동|면|읍|가)$/.test(t)) out.push(t);
  }
  return out;
}

export function matchesKeyword(f: Facility, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  return (
    normalize(f.name).includes(q) ||
    normalize(f.address).includes(q) ||
    (f.nearestStation ? stationKey(f.nearestStation).includes(stationKey(query)) : false)
  );
}

export function getSuggestions(
  query: string,
  facilities: Facility[],
  stations: Station[],
  limit = 10,
): Suggestion[] {
  const q = normalize(query);
  if (!q) return [];

  const facilityHits: Suggestion[] = facilities
    .filter((f) => normalize(f.name).includes(q))
    .map((f) => ({ type: 'facility', id: f.id, label: f.name, sub: f.address }));

  const regionSet = new Set<string>();
  for (const f of facilities) {
    for (const r of regionsOf(f.address)) {
      if (normalize(r).includes(q)) regionSet.add(r);
    }
  }
  const regionHits: Suggestion[] = [...regionSet]
    .sort((a, b) => a.length - b.length)
    .map((label) => ({ type: 'region', label }));

  const seen = new Set<string>();
  const stationHits: Suggestion[] = [];
  for (const s of stations) {
    const key = stationKey(s.name);
    if (!key.includes(stationKey(query)) || seen.has(key)) continue;
    seen.add(key);
    const label = s.name.endsWith('역') ? s.name : `${s.name}역`;
    stationHits.push({
      type: 'station',
      label,
      sub: s.line ?? '',
      position: { lat: s.lat, lng: s.lng },
    });
  }

  // 시설명을 먼저, 그다음 역·지역 순으로 골고루 보여준다
  return [...facilityHits.slice(0, 5), ...stationHits.slice(0, 3), ...regionHits.slice(0, 3)].slice(
    0,
    limit,
  );
}
