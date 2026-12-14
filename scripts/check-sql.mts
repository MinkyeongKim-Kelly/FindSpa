// Supabase 없이 SQL 파일에 오류가 없는지 확인한다 (PC 안에서 도는 Postgres: PGlite).
// 실행: npm run db:check
// Supabase 전용 기능(auth.users, auth.uid())은 흉내만 낸다.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PGlite } from '@electric-sql/pglite';

const root = join(import.meta.dirname, '..');
const read = (f: string) => readFileSync(join(root, 'supabase', f), 'utf8');

const db = new PGlite();

await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
  create role anon; create role authenticated;
`);

for (const file of ['001_schema.sql', '002_seed_sample.sql']) {
  await db.exec(read(file));
  console.log(`✔ ${file}`);
}

// 시드를 두 번 넣어도 되는지 (다시 실행해도 안전한지)
await db.exec(read('002_seed_sample.sql'));
console.log('✔ 002_seed_sample.sql 재실행');

const one = async (sql: string) => (await db.query<{ v: number }>(sql)).rows[0].v;
const checks: [string, number, number][] = [
  ['시설', await one('select count(*)::int v from facilities'), 30],
  ['노출 시설', await one(`select count(*)::int v from facilities where review_status = 'published'`), 29],
  ['영업시간 행', await one('select count(*)::int v from business_hours'), 7 * 30 - 6],
  ['임시 휴무', await one('select count(*)::int v from closures'), 1],
  ['사진', await one('select count(*)::int v from photos'), 120],
  ['역', await one('select count(*)::int v from stations'), 27],
];

let failed = false;
for (const [name, actual, expected] of checks) {
  const ok = actual === expected;
  failed ||= !ok;
  console.log(`${ok ? '✔' : '✘'} ${name}: ${actual}${ok ? '' : ` (예상 ${expected})`}`);
}
process.exit(failed ? 1 : 0);
