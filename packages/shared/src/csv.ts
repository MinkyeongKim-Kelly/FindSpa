// 엑셀(CSV) 대량 등록: 파일을 읽어 시설로 바꾸고, 행마다 오류를 알려 준다.
// 기능정의서 8장 "대량 등록 — 엑셀(CSV) 업로드로 시설 일괄 등록, 오류 행 표시"
//
// 규칙
// - 첫 줄은 제목 줄(아래 CSV_COLUMNS 의 header). 칸 순서는 달라도 됨
// - 여러 값은 "/" 로 구분 (예: 찜질방/스파)
// - 예/아니오 칸은 Y·N, 예·아니오, O·X 모두 인식
// - 등록된 시설은 모두 '초안' 상태로 들어감 (검수 후 노출)
// - 위도·경도를 비워 두면 관리자 웹이 주소로 좌표를 찾아 채운다 (네이버 키 필요)

import { emptyFacility, isValidKoreaCoord, validateFacility } from './admin';
import type { GeocodeCandidate } from './geocode';
import { AMENITY_LABEL, BATH_TYPE_LABEL, CATEGORIES, POLICY_LABEL, SAUNA_ROOM_LABEL, WEEKDAY_LABEL } from './labels';
import type { Amenity, BathType, Category, Facility, PolicyValue, PriceItem, SaunaRoom } from './types';

export interface CsvColumn {
  header: string;
  required?: boolean;
  example: string;
  help: string;
}

export const CSV_COLUMNS: CsvColumn[] = [
  { header: '시설명', required: true, example: '한빛 불가마 찜질방', help: '' },
  { header: '카테고리', required: true, example: '찜질방/스파', help: '찜질방, 스파, 온천, 동네 목욕탕, 호텔·리조트 스파, 가족탕·개별탕' },
  { header: '주소', required: true, example: '서울 중구 한강대로 405', help: '' },
  { header: '위도', example: '37.5530', help: '비워 두면 주소로 자동 변환 (네이버 키 필요)' },
  { header: '경도', example: '126.9690', help: '위도와 함께 넣거나 함께 비우기' },
  { header: '한줄소개', example: '서울역 도보 5분 24시간 찜질방', help: '' },
  { header: '전화번호', example: '02-000-0000', help: '' },
  { header: '홈페이지', example: '', help: '' },
  { header: '가까운역', example: '서울역', help: '' },
  { header: '역도보분', example: '5', help: '숫자(분)' },
  { header: '주차', example: 'Y', help: 'Y/N' },
  { header: '무료주차', example: 'N', help: 'Y/N' },
  { header: '24시간', example: 'N', help: 'Y면 영업시간 칸은 비워도 됨' },
  { header: '영업시작', example: '05:30', help: 'HH:MM' },
  { header: '영업종료', example: '22:00', help: 'HH:MM, 시작보다 이르면 다음 날 새벽까지' },
  { header: '주말시작', example: '', help: '토·일만 다를 때' },
  { header: '주말종료', example: '', help: '' },
  { header: '정기휴무', example: '월', help: '요일, 여러 개면 월/화' },
  { header: '휴무안내', example: '매주 월요일 휴무', help: '' },
  { header: '입장마감분', example: '30', help: '마감 몇 분 전 입장 종료' },
  { header: '성인요금', required: true, example: '13000', help: '숫자(원)' },
  { header: '아동요금', example: '9000', help: '' },
  { header: '경로요금', example: '', help: '' },
  { header: '탕종류', example: '열탕/냉탕/사우나', help: '열탕, 냉탕, 노천탕, 족욕, 사우나' },
  { header: '온천수', example: 'N', help: 'Y/N' },
  { header: '수질', example: '', help: '' },
  { header: '찜질방종류', example: '불한증막/소금방', help: '불한증막, 소금방, 얼음방, 숯방, 옥방, 황토방' },
  { header: '개별탕', example: 'N', help: 'Y/N' },
  { header: '편의시설', example: '수면실/식당/락커', help: '수면실, 식당, 마사지·때밀이, 키즈존, 피트니스, 락커, 와이파이, 숯불가마' },
  { header: '문신', example: '확인 필요', help: '허용, 불가, 확인 필요' },
  { header: '반려동물', example: '불가', help: '' },
  { header: '숙박', example: '허용', help: '' },
  { header: '남녀구분', example: 'Y', help: 'Y/N' },
  { header: '연령제한', example: '', help: '' },
  { header: '확인일', example: '2026-12-01', help: '요금·영업시간 확인 날짜 YYYY-MM-DD' },
];

// ---------- CSV 읽기 ----------

/**
 * 파일 바이트를 글자로 바꾼다.
 * 한글 윈도우 엑셀의 "CSV (쉼표로 분리)" 는 UTF-8 이 아니라 CP949(EUC-KR)로 저장하므로,
 * UTF-8 로 읽다가 깨지면 EUC-KR 로 다시 읽는다.
 */
export function decodeCsvBytes(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('euc-kr').decode(bytes);
  }
}

/** 따옴표·줄바꿈·쉼표가 들어간 칸까지 처리하는 CSV 파서 */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, ''); // 엑셀 UTF-8 BOM 제거
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const csvCell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** 빈 양식 (제목 줄 + 예시 1줄). 엑셀에서 한글이 깨지지 않게 BOM 을 붙인다 */
export function csvTemplate(): string {
  return (
    '﻿' +
    [CSV_COLUMNS.map((c) => c.header), CSV_COLUMNS.map((c) => c.example)]
      .map((r) => r.map(csvCell).join(','))
      .join('\r\n') +
    '\r\n'
  );
}

// ---------- 행 → 시설 ----------

const reverse = <K extends string>(labels: Record<K, string>): Map<string, K> =>
  new Map(Object.entries(labels).map(([k, v]) => [norm(v as string), k as K]));

const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

const CATEGORY_BY_LABEL = new Map<string, Category>(CATEGORIES.map((c) => [norm(c.label), c.key]));
// 자주 쓰는 줄임말
CATEGORY_BY_LABEL.set(norm('목욕탕'), 'bathhouse');
CATEGORY_BY_LABEL.set(norm('호텔스파'), 'hotel_spa');
CATEGORY_BY_LABEL.set(norm('가족탕'), 'private_bath');
CATEGORY_BY_LABEL.set(norm('개별탕'), 'private_bath');

const BATH_BY_LABEL = reverse<BathType>(BATH_TYPE_LABEL);
const SAUNA_BY_LABEL = reverse<SaunaRoom>(SAUNA_ROOM_LABEL);
const AMENITY_BY_LABEL = reverse<Amenity>(AMENITY_LABEL);
AMENITY_BY_LABEL.set(norm('마사지'), 'massage');
AMENITY_BY_LABEL.set(norm('때밀이'), 'massage');
AMENITY_BY_LABEL.set(norm('세신'), 'massage');
const POLICY_BY_LABEL = reverse<PolicyValue>(POLICY_LABEL);
POLICY_BY_LABEL.set(norm('가능'), 'allowed');
POLICY_BY_LABEL.set(norm('불가능'), 'not_allowed');
POLICY_BY_LABEL.set(norm('확인필요'), 'unknown');
const DAY_BY_LABEL = new Map(WEEKDAY_LABEL.map((d, i) => [d, i]));

export interface CsvRowResult {
  /** 엑셀에서 보이는 줄 번호 (제목 줄 = 1) */
  line: number;
  name: string;
  facility: Facility | null;
  errors: string[];
  /** 위도·경도가 비어 있어 주소로 좌표를 찾아야 하는 줄 (찾기 전에는 등록하지 않음) */
  needsCoords: boolean;
}

export interface CsvImportResult {
  rows: CsvRowResult[];
  /** 파일 전체 문제 (제목 줄 누락 등) */
  fileErrors: string[];
}

export function importFacilitiesCsv(text: string): CsvImportResult {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], fileErrors: ['파일이 비어 있습니다'] };

  const headers = table[0].map((h) => h.trim());
  const index = new Map(headers.map((h, i) => [h, i]));
  const missing = CSV_COLUMNS.filter((c) => c.required && !index.has(c.header)).map((c) => c.header);
  if (missing.length) {
    return { rows: [], fileErrors: [`필수 칸이 없습니다: ${missing.join(', ')} (양식 파일의 제목 줄을 그대로 쓰세요)`] };
  }

  const rows = table.slice(1).map((cells, i) => {
    const get = (header: string) => {
      const at = index.get(header);
      return at === undefined ? '' : (cells[at] ?? '').trim();
    };
    return rowToFacility(get, i + 2);
  });
  return { rows, fileErrors: [] };
}

function rowToFacility(get: (header: string) => string, line: number): CsvRowResult {
  const errors: string[] = [];
  const f = emptyFacility();
  f.dataSource = 'csv';
  f.reviewStatus = 'draft';

  const list = (header: string) =>
    get(header)
      .split(/[/|]/)
      .map((s) => s.trim())
      .filter(Boolean);

  function mapList<T>(header: string, table: Map<string, T>): T[] {
    const out: T[] = [];
    for (const v of list(header)) {
      const key = table.get(norm(v));
      if (key === undefined) errors.push(`${header}: "${v}" 은(는) 알 수 없는 값`);
      else if (!out.includes(key)) out.push(key);
    }
    return out;
  }

  function yesNo(header: string): boolean | null {
    const v = norm(get(header));
    if (v === '') return null;
    if (['y', 'yes', '예', 'o', '있음', '가능', 'true', '1'].includes(v)) return true;
    if (['n', 'no', '아니오', '아니요', 'x', '없음', '불가', 'false', '0'].includes(v)) return false;
    errors.push(`${header}: "${get(header)}" 은(는) Y 또는 N 으로 써 주세요`);
    return null;
  }

  function num(header: string, required = false): number | null {
    const raw = get(header).replace(/[,원분\s]/g, '');
    if (raw === '') {
      if (required) errors.push(`${header}: 비어 있음`);
      return null;
    }
    const n = Number(raw);
    if (!Number.isFinite(n)) {
      errors.push(`${header}: "${get(header)}" 은(는) 숫자가 아님`);
      return null;
    }
    return n;
  }

  function policy(header: string): PolicyValue {
    const v = get(header);
    if (!v) return 'unknown';
    const p = POLICY_BY_LABEL.get(norm(v));
    if (!p) {
      errors.push(`${header}: "${v}" 은(는) 허용·불가·확인 필요 중 하나로 써 주세요`);
      return 'unknown';
    }
    return p;
  }

  f.name = get('시설명');
  f.categories = mapList('카테고리', CATEGORY_BY_LABEL);
  f.address = get('주소');
  f.summary = get('한줄소개') || null;
  f.phone = get('전화번호') || null;
  f.website = get('홈페이지') || null;
  f.nearestStation = get('가까운역') || null;
  f.stationWalkMin = num('역도보분');
  f.parkingAvailable = yesNo('주차');
  f.parkingFree = yesNo('무료주차');

  const lat = num('위도');
  const lng = num('경도');
  const needsCoords = lat == null && lng == null;
  if ((lat == null) !== (lng == null)) {
    errors.push('위도·경도: 둘 다 넣거나 둘 다 비우세요 (비우면 주소로 자동 변환)');
  }
  if (lat != null && lng != null) {
    // 위도·경도를 바꿔 쓰는 실수가 많아서 따로 알려 준다
    if (!isValidKoreaCoord(lat, lng) && isValidKoreaCoord(lng, lat)) {
      errors.push('위도·경도가 서로 바뀐 것 같습니다');
    }
    f.lat = lat;
    f.lng = lng;
  }

  f.is24h = yesNo('24시간') ?? false;
  if (!f.is24h) {
    const open = get('영업시작');
    const close = get('영업종료');
    if (!open || !close) errors.push('영업시작·영업종료: 24시간이 아니면 둘 다 필요');
    const wOpen = get('주말시작') || open;
    const wClose = get('주말종료') || close;
    const closed = new Set<number>();
    for (const d of list('정기휴무')) {
      const day = DAY_BY_LABEL.get(d.replace(/요일$/, ''));
      if (day === undefined) errors.push(`정기휴무: "${d}" 은(는) 요일이 아님 (월, 화 …)`);
      else closed.add(day);
    }
    f.weeklyHours = Array.from({ length: 7 }, (_, day) => {
      if (closed.has(day)) return null;
      const weekend = day === 0 || day === 6;
      return { open: padTime(weekend ? wOpen : open), close: padTime(weekend ? wClose : close) };
    });
  } else {
    f.weeklyHours = Array.from({ length: 7 }, () => ({ open: '00:00', close: '00:00' }));
  }
  f.holidayNote = get('휴무안내') || null;
  f.lastEntryMinutes = num('입장마감분');

  const adult = num('성인요금', true);
  f.baseAdultPrice = adult ?? 0;
  const prices: PriceItem[] = [];
  if (adult != null) prices.push({ audience: 'adult', slot: 'all', label: '성인', amount: adult });
  const child = num('아동요금');
  if (child != null) prices.push({ audience: 'child', slot: 'all', label: '아동', amount: child });
  const senior = num('경로요금');
  if (senior != null) prices.push({ audience: 'senior', slot: 'all', label: '경로', amount: senior });
  f.prices = prices;

  f.bathTypes = mapList('탕종류', BATH_BY_LABEL);
  f.springWater = yesNo('온천수') ?? false;
  f.waterType = get('수질') || null;
  f.saunaRooms = mapList('찜질방종류', SAUNA_BY_LABEL);
  f.hasPrivateBath = yesNo('개별탕') ?? false;
  f.amenities = mapList('편의시설', AMENITY_BY_LABEL);
  f.tattooPolicy = policy('문신');
  f.petPolicy = policy('반려동물');
  f.overnightPolicy = policy('숙박');
  f.genderSeparated = yesNo('남녀구분');
  f.ageLimit = get('연령제한') || null;

  const checked = get('확인일');
  if (checked) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checked)) errors.push(`확인일: "${checked}" 은(는) YYYY-MM-DD 형식이 아님`);
    else f.pricesCheckedAt = f.hoursCheckedAt = f.lastVerifiedAt = checked;
  }

  // 칸 단위 오류가 없을 때만 전체 규칙 검사 (같은 문제를 두 번 알리지 않도록)
  if (errors.length === 0) {
    for (const issue of validateFacility(f)) {
      if (needsCoords && issue.field === 'lat') continue; // 좌표는 나중에 주소로 채운다
      errors.push(issue.message);
    }
  }

  const ok = errors.length === 0;
  return { line, name: f.name || '(이름 없음)', facility: ok ? f : null, errors, needsCoords: ok && needsCoords };
}

/**
 * 주소로 찾은 좌표 후보를 CSV 줄에 반영한다.
 * 후보가 딱 하나일 때만 채우고, 없거나 여러 개면 직접 넣도록 오류로 돌려준다.
 */
export function applyCsvGeocode(row: CsvRowResult, candidates: GeocodeCandidate[]): CsvRowResult {
  if (!row.needsCoords || !row.facility) return row;
  if (candidates.length === 1) {
    const { lat, lng } = candidates[0];
    return { ...row, needsCoords: false, facility: { ...row.facility, lat, lng } };
  }
  const reason =
    candidates.length === 0
      ? '주소로 좌표를 찾지 못했습니다. 도로명 주소로 고치거나 위도·경도를 직접 넣으세요'
      : `주소에 맞는 곳이 ${candidates.length}개입니다. 주소를 더 자세히 쓰거나 위도·경도를 직접 넣으세요`;
  return { ...row, needsCoords: false, facility: null, errors: [reason] };
}

/** "5:30" → "05:30" */
function padTime(t: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : t;
}
