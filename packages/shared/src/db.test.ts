// DB에 들어간 시드 데이터를 다시 읽어 변환하면 샘플 원본과 똑같은지 확인한다.
// Supabase 없이 PC 안의 Postgres(PGlite)로 검사한다.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PGlite } from '@electric-sql/pglite';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { fetchFacilities, rowToFacility, type FacilityRow } from './db';
import { ALL_SAMPLE_FACILITIES } from './sample';

const sqlDir = join(import.meta.dirname, '../../../supabase');

// Supabase REST(FACILITY_SELECT)가 돌려주는 모양과 같게 하위 테이블을 붙인다
const NESTED_QUERY = `
select to_jsonb(f) || jsonb_build_object(
  'business_hours', coalesce((select jsonb_agg(jsonb_build_object('day_of_week', h.day_of_week, 'open_time', h.open_time, 'close_time', h.close_time)) from business_hours h where h.facility_id = f.id), '[]'),
  'closures', coalesce((select jsonb_agg(jsonb_build_object('start_date', c.start_date, 'end_date', c.end_date, 'reason', c.reason)) from closures c where c.facility_id = f.id), '[]'),
  'prices', coalesce((select jsonb_agg(jsonb_build_object('audience', p.audience, 'time_slot', p.time_slot, 'label', p.label, 'amount', p.amount, 'sort_order', p.sort_order) order by p.sort_order desc) from prices p where p.facility_id = f.id), '[]'),
  'photos', coalesce((select jsonb_agg(jsonb_build_object('url', p.url, 'tag', p.tag, 'is_main', p.is_main, 'sort_order', p.sort_order) order by p.sort_order desc) from photos p where p.facility_id = f.id), '[]')
) as row
from facilities f order by slug`;

let rows: FacilityRow[] = [];

beforeAll(async () => {
  const db = new PGlite();
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    create role anon; create role authenticated;
  `);
  await db.exec(readFileSync(join(sqlDir, '001_schema.sql'), 'utf8'));
  await db.exec(readFileSync(join(sqlDir, '002_seed_sample.sql'), 'utf8'));
  rows = (await db.query<{ row: FacilityRow }>(NESTED_QUERY)).rows.map((r) => r.row);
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
