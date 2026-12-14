// DB에 들어간 시드 데이터를 다시 읽어 변환하면 샘플 원본과 똑같은지 확인한다.
// Supabase 없이 PC 안의 Postgres(PGlite)로 검사한다.

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { fetchFacilities, rowToFacility, type FacilityRow } from './db';
import { ALL_SAMPLE_FACILITIES } from './sample';
import { createTestDb, NESTED_FACILITY_QUERY } from './test-db';

let rows: FacilityRow[] = [];

beforeAll(async () => {
  const db = await createTestDb(['001_schema.sql', '002_seed_sample.sql']);
  rows = (await db.query<{ row: FacilityRow }>(`${NESTED_FACILITY_QUERY} order by slug`)).rows.map((r) => r.row);
  await db.close();
}, 30_000);

describe('DB 행 → Facility 변환', () => {
  it('시드 30곳을 모두 읽는다', () => {
    expect(rows).toHaveLength(ALL_SAMPLE_FACILITIES.length);
  });

  it('변환 결과가 샘플 원본과 같다 (id만 DB 값)', () => {
    for (const row of rows) {
      const sample = ALL_SAMPLE_FACILITIES.find((f) => f.id === row.slug);
      expect(sample, row.slug ?? '').toBeDefined();
      const sampleClosures = sample!.closures.map((c) => ({ ...c, reason: c.reason ?? null }));
      expect(rowToFacility(row)).toEqual({ ...sample!, id: row.id, closures: sampleClosures });
    }
  });

  it('시각은 HH:MM, 순서는 sort_order 기준', () => {
    const s06 = rowToFacility(rows.find((r) => r.slug === 's06')!);
    expect(s06.weeklyHours.every((h) => h === null || /^\d\d:\d\d$/.test(h.close))).toBe(true);
    expect(s06.photos[0].isMain).toBe(true);
  });
});

describe('fetchFacilities', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('공개 키를 apikey 헤더로 보내고 결과를 변환한다', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(rows.slice(0, 2)), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const list = await fetchFacilities({ url: 'https://abc.supabase.co/', key: 'pk' });
    expect(list).toHaveLength(2);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url.startsWith('https://abc.supabase.co/rest/v1/facilities?select=')).toBe(true);
    expect((init.headers as Record<string, string>).apikey).toBe('pk');
  });

  it('서버 오류는 예외로 알린다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 401 })));
    await expect(fetchFacilities({ url: 'https://abc.supabase.co', key: 'x' })).rejects.toThrow('401');
  });
});
