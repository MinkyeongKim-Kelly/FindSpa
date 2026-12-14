// Supabase 없이 SQL 파일에 오류가 없는지 확인한다 (PC 안에서 도는 Postgres: PGlite).
// 실행: npm run db:check
// Supabase 전용 기능(auth.users, auth.uid(), storage)은 흉내만 낸다.

import { PGlite } from '@electric-sql/pglite';

import { readSql, SQL_FILES, SUPABASE_MOCK } from '../packages/shared/src/test-db';

const read = readSql;
const db = new PGlite();
await db.exec(SUPABASE_MOCK);

for (const file of SQL_FILES) {
  await db.exec(read(file));
  console.log(`✔ ${file}`);
}

// 관리자 SQL 도 다시 실행해도 안전한지
await db.exec(read('003_admin.sql'));
console.log('✔ 003_admin.sql 재실행');

// 시드를 두 번 넣어도 되는지 (다시 실행해도 안전한지)
await db.exec(read('002_seed_sample.sql'));
console.log('✔ 002_seed_sample.sql 재실행');

const one = async (sql: string) => (await db.query<{ v: number }>(sql)).rows[0].v;
const checks: [string, number, number][] = [
  ['시설', await one('select count(*)::int v from facilities'), 30],
  ['노출 시설', await one(`select count(*)::int v from facilities where review_status = 'published'`), 29],
  ['영업시간 행', await one('select count(*)::int v from business_hours'), 7 * 30 - 6],
  ['임시 휴무', await one('select count(*)::int v from closures'), 1],
  ['사진', await one('select count(*)::int v from photos'), 150], // 시설 30곳 × 예시 사진 5장
  ['역', await one('select count(*)::int v from stations'), 27],
];

let failed = false;
for (const [name, actual, expected] of checks) {
  const ok = actual === expected;
  failed ||= !ok;
  console.log(`${ok ? '✔' : '✘'} ${name}: ${actual}${ok ? '' : ` (예상 ${expected})`}`);
}
process.exit(failed ? 1 : 0);
