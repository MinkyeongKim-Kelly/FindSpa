import { describe, expect, it } from 'vitest';

import { validateFacility } from './admin';
import { CSV_COLUMNS, applyCsvGeocode, csvTemplate, importFacilitiesCsv, parseCsv } from './csv';

const header = CSV_COLUMNS.map((c) => c.header).join(',');
const q = (v: string) => (v.includes(',') ? `"${v}"` : v);
const cols = (values: Record<string, string>) => CSV_COLUMNS.map((c) => q(values[c.header] ?? '')).join(',');

const BASE = {
  시설명: '테스트 목욕탕',
  카테고리: '동네 목욕탕',
  주소: '서울 어딘가',
  위도: '37.55',
  경도: '126.97',
  영업시작: '5:30',
  영업종료: '20:00',
  성인요금: '9,000',
};

describe('parseCsv', () => {
  it('따옴표 안의 쉼표·줄바꿈·따옴표, BOM, CRLF 처리', () => {
    const rows = parseCsv('﻿a,b\r\n"1,2","줄\n바꿈"\r\n"say ""hi""",\r\n\r\n');
    expect(rows).toEqual([['a', 'b'], ['1,2', '줄\n바꿈'], ['say "hi"', '']]);
  });
});

describe('importFacilitiesCsv', () => {
  it('양식 파일의 예시 줄은 그대로 등록 가능', () => {
    const { rows, fileErrors } = importFacilitiesCsv(csvTemplate());
    expect(fileErrors).toEqual([]);
    expect(rows[0].errors).toEqual([]);
    const f = rows[0].facility!;
    expect(f.categories).toEqual(['jjimjilbang', 'spa']);
    expect(f.weeklyHours[1]).toBeNull(); // 월요일 휴무
    expect(f.weeklyHours[2]).toEqual({ open: '05:30', close: '22:00' });
    expect(f.reviewStatus).toBe('draft');
    expect(f.dataSource).toBe('csv');
    expect(f.prices.map((p) => p.amount)).toEqual([13000, 9000]);
    expect(f.pricesCheckedAt).toBe('2026-12-01');
  });

  it('기본 값 해석: 쉼표 있는 금액, 한 자리 시각, 줄임말', () => {
    const { rows } = importFacilitiesCsv(`${header}\n${cols({ ...BASE, 카테고리: '목욕탕/가족탕', 편의시설: '세신/락커', 문신: '가능', 정기휴무: '월요일/화' })}`);
    const f = rows[0].facility!;
    expect(rows[0].errors).toEqual([]);
    expect(f.baseAdultPrice).toBe(9000);
    expect(f.categories).toEqual(['bathhouse', 'private_bath']);
    expect(f.amenities).toEqual(['massage', 'locker']);
    expect(f.tattooPolicy).toBe('allowed');
    expect(f.weeklyHours[1]).toBeNull();
    expect(f.weeklyHours[2]).toBeNull();
    expect(f.weeklyHours[3]).toEqual({ open: '05:30', close: '20:00' });
  });

  it('오류 행은 줄 번호와 이유를 알려 주고 나머지 행은 살린다', () => {
    const csv = [
      header,
      cols(BASE),
      cols({ ...BASE, 시설명: '', 카테고리: '사우나방', 위도: '126.97', 경도: '37.55', 주차: '아마' }),
      cols({ ...BASE, 성인요금: '' }),
    ].join('\n');
    const { rows } = importFacilitiesCsv(csv);
    expect(rows.map((r) => r.line)).toEqual([2, 3, 4]);
    expect(rows[0].facility).not.toBeNull();
    expect(rows[1].facility).toBeNull();
    expect(rows[1].errors).toEqual([
      '카테고리: "사우나방" 은(는) 알 수 없는 값',
      '주차: "아마" 은(는) Y 또는 N 으로 써 주세요',
      '위도·경도가 서로 바뀐 것 같습니다',
    ]);
    expect(rows[2].errors).toEqual(['성인요금: 비어 있음']);
  });

  it('필수 칸이 없는 파일은 파일 오류', () => {
    expect(importFacilitiesCsv('이름,주소\n가,나').fileErrors[0]).toContain('시설명');
  });

  it('위도·경도를 비우면 좌표 찾기 대기, 하나만 넣으면 오류', () => {
    const { rows } = importFacilitiesCsv(
      [header, cols({ ...BASE, 위도: '', 경도: '' }), cols({ ...BASE, 경도: '' })].join('\n'),
    );
    expect(rows[0].errors).toEqual([]);
    expect(rows[0].needsCoords).toBe(true);
    expect(rows[0].facility).not.toBeNull();
    expect(rows[1].needsCoords).toBe(false);
    expect(rows[1].errors[0]).toContain('둘 다 넣거나');
    expect(rows.every((r) => r.line > 1)).toBe(true);
  });

  it('applyCsvGeocode: 후보가 하나면 채우고, 없거나 여러 개면 오류', () => {
    const [row] = importFacilitiesCsv(`${header}\n${cols({ ...BASE, 위도: '', 경도: '' })}`).rows;
    const one = { roadAddress: 'a', jibunAddress: 'b', lat: 37.5, lng: 127 };
    const filled = applyCsvGeocode(row, [one]);
    expect(filled.needsCoords).toBe(false);
    expect([filled.facility!.lat, filled.facility!.lng]).toEqual([37.5, 127]);
    expect(validateFacility(filled.facility!)).toEqual([]);
    expect(applyCsvGeocode(row, []).facility).toBeNull();
    expect(applyCsvGeocode(row, [one, one]).errors[0]).toContain('2개');
    // 이미 좌표가 있는 줄은 그대로
    const [plain] = importFacilitiesCsv(`${header}\n${cols(BASE)}`).rows;
    expect(applyCsvGeocode(plain, [])).toBe(plain);
  });

  it('24시간이면 영업시간 칸 없이도 등록', () => {
    const { rows } = importFacilitiesCsv(`${header}\n${cols({ ...BASE, '24시간': 'Y', 영업시작: '', 영업종료: '' })}`);
    expect(rows[0].errors).toEqual([]);
    expect(rows[0].facility!.is24h).toBe(true);
  });
});
