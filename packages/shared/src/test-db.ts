// 테스트 전용: PC 안의 Postgres(PGlite)에 Supabase 와 비슷한 환경을 만들고 SQL 파일을 적용한다.
// Supabase 전용 기능(auth.users, auth.uid(), storage)은 흉내만 낸다.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PGlite } from '@electric-sql/pglite';

export const SQL_DIR = join(import.meta.dirname, '../../../supabase');
export const SQL_FILES = ['001_schema.sql', '002_seed_sample.sql', '003_admin.sql'];

/** auth.uid() 는 set_config('test.uid', ...) 로 바꿀 수 있다 */
export const SUPABASE_MOCK = `
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('test.uid', true), '')::uuid
  $$;
  create role anon; create role authenticated;
  -- Supabase 처럼 auth.uid() 는 누구나 쓸 수 있게. 테이블 권한은 주지 않는다 (최근 Supabase 와 같음: SQL 의 grant 로 직접 줌)
  grant usage on schema auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text not null, public boolean default false);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
`;

export function readSql(file: string): string {
  return readFileSync(join(SQL_DIR, file), 'utf8');
}

export async function createTestDb(files: string[] = SQL_FILES): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_MOCK);
  for (const f of files) await db.exec(readSql(f));
  return db;
}

/** Supabase REST(FACILITY_SELECT)가 돌려주는 모양과 같게 하위 테이블을 붙여 읽는다 */
export const NESTED_FACILITY_QUERY = `
select to_jsonb(f) || jsonb_build_object(
  'business_hours', coalesce((select jsonb_agg(jsonb_build_object('day_of_week', h.day_of_week, 'open_time', h.open_time, 'close_time', h.close_time)) from business_hours h where h.facility_id = f.id), '[]'),
  'closures', coalesce((select jsonb_agg(jsonb_build_object('start_date', c.start_date, 'end_date', c.end_date, 'reason', c.reason)) from closures c where c.facility_id = f.id), '[]'),
  'prices', coalesce((select jsonb_agg(jsonb_build_object('audience', p.audience, 'time_slot', p.time_slot, 'label', p.label, 'amount', p.amount, 'sort_order', p.sort_order) order by p.sort_order desc) from prices p where p.facility_id = f.id), '[]'),
  'photos', coalesce((select jsonb_agg(jsonb_build_object('url', p.url, 'tag', p.tag, 'is_main', p.is_main, 'sort_order', p.sort_order) order by p.sort_order desc) from photos p where p.facility_id = f.id), '[]')
) as row
from facilities f`;
