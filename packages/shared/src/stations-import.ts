// 공공데이터 "전국도시철도역사정보표준데이터" CSV → 수도권 역 목록.
// 파일은 data.go.kr 에서 받는다 (docs/키-발급-가이드.md 4장). 실행: npm run stations:sql
//
// 칸 이름은 배포 시기마다 조금씩 달라서 여러 이름을 받아들인다.
// 수도권 판단: 도로명·지번 주소가 서울·경기·인천으로 시작하면 수도권.
// 주소가 비어 있으면 좌표가 수도권 범위 안인지로 판단한다.

import { isValidKoreaCoord } from './admin';
import { parseCsv } from './csv';
import type { Station } from './types';

const COLUMN_NAMES = {
  name: ['역사명', '역명', '역이름'],
  line: ['노선명', '호선', '노선'],
  lat: ['역위도', '위도'],
  lng: ['역경도', '경도'],
  address: ['역사도로명주소', '도로명주소', '역사지번주소', '지번주소', '주소'],
} as const;

const METRO_PREFIX = /^(서울|경기|인천)/;

/** 주소가 없을 때 쓰는 수도권 대략 범위 (강화·가평·평택·여주까지) */
const METRO_BOX = { latMin: 36.85, latMax: 38.3, lngMin: 126.0, lngMax: 127.9 };

export function isMetroArea(address: string, lat: number, lng: number): boolean {
  const a = address.trim();
  if (a) return METRO_PREFIX.test(a);
  return lat >= METRO_BOX.latMin && lat <= METRO_BOX.latMax && lng >= METRO_BOX.lngMin && lng <= METRO_BOX.lngMax;
}

export interface StationImportResult {
  stations: Station[];
  /** 수도권이 아니라서 뺀 역 수 */
  outsideMetro: number;
  /** 좌표가 없거나 이상해서 뺀 줄 (줄 번호와 이유) */
  invalid: string[];
  /** 파일 전체 문제 (필요한 칸 없음 등) */
  fileErrors: string[];
}

export function importStationsCsv(text: string): StationImportResult {
  const table = parseCsv(text);
  const result: StationImportResult = { stations: [], outsideMetro: 0, invalid: [], fileErrors: [] };
  if (table.length === 0) {
    result.fileErrors.push('파일이 비어 있습니다');
    return result;
  }

  const headers = table[0].map((h) => h.trim());
  const find = (names: readonly string[]) => headers.findIndex((h) => names.includes(h));
  const col = {
    name: find(COLUMN_NAMES.name),
    line: find(COLUMN_NAMES.line),
    lat: find(COLUMN_NAMES.lat),
    lng: find(COLUMN_NAMES.lng),
    address: find(COLUMN_NAMES.address),
  };
  const missing = (['name', 'lat', 'lng'] as const).filter((k) => col[k] < 0).map((k) => COLUMN_NAMES[k][0]);
  if (missing.length) {
    result.fileErrors.push(`필요한 칸이 없습니다: ${missing.join(', ')} (전국도시철도역사정보표준데이터 CSV 가 맞는지 확인하세요)`);
    return result;
  }

  const seen = new Set<string>();
  table.slice(1).forEach((cells, i) => {
    const get = (at: number) => (at < 0 ? '' : (cells[at] ?? '').trim());
    const line = i + 2;
    const name = get(col.name);
    const lat = Number(get(col.lat));
    const lng = Number(get(col.lng));
    if (!name) {
      result.invalid.push(`${line}줄: 역 이름이 비어 있음`);
      return;
    }
    if (!get(col.lat) || !get(col.lng) || !Number.isFinite(lat) || !Number.isFinite(lng) || !isValidKoreaCoord(lat, lng)) {
      result.invalid.push(`${line}줄: ${name} 좌표가 없거나 한국 범위가 아님`);
      return;
    }
    if (!isMetroArea(get(col.address), lat, lng)) {
      result.outsideMetro++;
      return;
    }
    const lineName = get(col.line) || null;
    const key = `${name}|${lineName ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    result.stations.push({ name, line: lineName, lat, lng });
  });

  result.stations.sort((a, b) => a.name.localeCompare(b.name, 'ko') || (a.line ?? '').localeCompare(b.line ?? '', 'ko'));
  return result;
}

const sqlText = (v: string | null | undefined) => (v == null ? 'null' : `'${v.replace(/'/g, "''")}'`);

/** stations 테이블에 넣는 SQL. 같은 역·노선이 있으면 좌표만 고친다 (다시 실행해도 안전) */
export function stationsToSql(stations: Station[]): string {
  const values = stations.map((s) => `  (${sqlText(s.name)}, ${sqlText(s.line)}, ${s.lat}, ${s.lng})`).join(',\n');
  return [
    '-- 수도권 지하철역 (공공데이터: 전국도시철도역사정보표준데이터)',
    '-- 만든 방법: data/raw 에 CSV 를 넣고 npm run stations:sql',
    '-- 사용법: Supabase SQL Editor 에 전체를 붙여넣고 Run. 다시 실행해도 안전함.',
    '',
    stations.length === 0
      ? '-- (넣을 역이 없음)'
      : `insert into stations (name, line, lat, lng) values\n${values}\non conflict (name, line) do update set lat = excluded.lat, lng = excluded.lng;`,
    '',
  ].join('\n');
}
