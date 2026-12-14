import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { emptyFacility, facilityToSavePayload, publishWarnings, validateFacility } from './admin';
import { rowToFacility, type FacilityRow } from './db';
import { ALL_SAMPLE_FACILITIES } from './sample';
import { createTestDb, NESTED_FACILITY_QUERY } from './test-db';
import type { Facility } from './types';

const sample = (slug: string) => ALL_SAMPLE_FACILITIES.find((f) => f.id === slug)!;
const ADMIN = '00000000-0000-0000-0000-00000000000a';

describe('validateFacility', () => {
  it('샘플 30곳은 모두 통과', () => {
    for (const f of ALL_SAMPLE_FACILITIES) expect(validateFacility(f), f.id).toEqual([]);
  });

  it('빈 시설은 필수 항목 오류', () => {
    const fields = validateFacility(emptyFacility()).map((i) => i.field);
    expect(fields).toEqual(expect.arrayContaining(['name', 'categories', 'address', 'lat']));
  });

  it('잘못된 시간·휴무 날짜·요금을 잡는다', () => {
    const f: Facility = {
      ...sample('s03'),
      weeklyHours: [{ open: '5:30', close: '20:00' }, null, null, null, null, null, null],
      closures: [{ start: '2026-12-10', end: '2026-12-01' }],
      prices: [{ audience: 'adult', slot: 'all', label: '', amount: -1 }],
    };
    const fields = validateFacility(f).map((i) => i.field);
    expect(fields).toEqual(['weeklyHours.0', 'closures.0', 'prices.0', 'prices.0']);
  });

  it('24시간 시설은 영업시간 칸을 보지 않는다', () => {
    expect(validateFacility({ ...sample('s01'), weeklyHours: Array(7).fill(null) })).toEqual([]);
  });

  it('노출 전 경고: 대표 사진·요금 확인일', () => {
    const f = { ...sample('s01'), photos: [], pricesCheckedAt: null };
    expect(publishWarnings(f)).toEqual(['대표 사진이 없습니다', '요금 확인일이 없습니다']);
    expect(publishWarnings(sample('s01'))).toEqual([]);
  });
});

describe('save_facility (DB 함수)', () => {
  let db: PGlite;
  const read = async (id: string) =>
    rowToFacility(
      (await db.query<{ row: FacilityRow }>(`${NESTED_FACILITY_QUERY} where f.id = $1`, [id])).rows[0].row,
    );
  const save = async (f: Facility) =>
    (await db.query<{ id: string }>('select save_facility($1::jsonb) as id', [JSON.stringify(facilityToSavePayload(f))]))
      .rows[0].id;

  beforeAll(async () => {
    db = await createTestDb();
    await db.exec(`insert into auth.users (id) values ('${ADMIN}'); insert into admins values ('${ADMIN}');`);
  }, 30_000);
  afterAll(() => db.close());

  it('관리자가 아니면 거부', async () => {
    await db.exec(`select set_config('test.uid', '', false)`);
    await expect(save({ ...sample('s05'), id: '' })).rejects.toThrow('관리자만');
  });

  it('새로 등록 → 다시 읽으면 입력과 같다 (샘플 30곳 전부)', async () => {
    await db.exec(`select set_config('test.uid', '${ADMIN}', false)`);
    for (const f of ALL_SAMPLE_FACILITIES) {
      const id = await save({ ...f, id: '' });
      const back = await read(id);
      expect(back).toEqual({ ...f, id, closures: f.closures.map((c) => ({ ...c, reason: c.reason ?? null })) });
    }
  });

  it('수정하면 하위 항목이 교체되고 찜 수는 유지된다', async () => {
    const id = await save({ ...sample('s07'), id: '' });
    await db.exec(`update facilities set favorite_count = 5 where id = '${id}'`);
    const edited: Facility = {
      ...(await read(id)),
      name: '이름 바꿈',
      prices: [{ audience: 'adult', slot: 'all', label: '성인', amount: 10000 }],
      weeklyHours: [null, { open: '06:00', close: '21:00' }, null, null, null, null, null],
      reviewStatus: 'published',
    };
    expect(await save(edited)).toBe(id);
    const back = await read(id);
    expect(back.name).toBe('이름 바꿈');
    expect(back.prices).toHaveLength(1);
    expect(back.weeklyHours.filter(Boolean)).toHaveLength(1);
    expect(back.favoriteCount).toBe(5);
    expect(back.reviewStatus).toBe('published');
  });

  it('잘못된 값이면 전부 취소 (반쯤 저장되지 않음)', async () => {
    const before = (await db.query<{ n: number }>('select count(*)::int n from facilities')).rows[0].n;
    const bad = { ...sample('s08'), id: '', prices: [{ audience: 'adult' as const, slot: 'all' as const, label: 'x', amount: -5 }] };
    await expect(save(bad)).rejects.toThrow();
    const after = (await db.query<{ n: number }>('select count(*)::int n from facilities')).rows[0].n;
    expect(after).toBe(before);
  });
});
