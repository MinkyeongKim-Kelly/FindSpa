// Supabase SQL Editor 에 한 번에 붙여넣을 수 있게 001·002·003 SQL 을 한 파일로 합친다.
// 실행: npm run db:bundle → supabase/setup_all.sql (001~003 을 고치면 다시 실행해서 함께 올림. CI 가 최신인지 확인)
// - 전체를 하나의 트랜잭션(begin~commit)으로 감싸서, 중간에 오류가 나면 아무것도 바뀌지 않는다
//   (반쯤 설치된 상태가 되면 다시 실행할 때 "already exists" 오류가 나기 때문)
// - 만든 뒤 PC 안 Postgres(PGlite)에 실제로 적용해 오류가 없는지 확인한다

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PGlite } from '@electric-sql/pglite';

import { readSql, SQL_DIR, SQL_FILES, SUPABASE_MOCK } from '../packages/shared/src/test-db';

/** 파일 안의 begin; / commit; 줄은 빼고 전체를 한 번만 감싼다 */
const stripTx = (sql: string) =>
  sql
    .split(/\r?\n/)
    .filter((line) => !/^\s*(begin|commit)\s*;\s*$/i.test(line))
    .join('\n');

const parts = SQL_FILES.map(
  (f) => `-- =====================================================================\n-- ${f}\n-- =====================================================================\n${stripTx(readSql(f))}\n`,
);

const bundle = `-- Fand Spa DB 처음 설치 (001 스키마 + 002 샘플 시설 30곳 + 003 관리자 기능)
-- 사용법: Supabase > SQL Editor > New query 에 이 파일 전체를 붙여넣고 Run.
-- 처음 한 번만 실행하세요. 중간에 오류가 나면 아무것도 바뀌지 않으니, 오류 문구를 알려 주세요.
-- 이 파일은 npm run db:bundle 로 만든 것입니다. 직접 고치지 말고 001~003 을 고친 뒤 다시 만드세요.

begin;

${parts.join('\n')}
commit;
`;

const out = join(SQL_DIR, 'setup_all.sql');
// 윈도우(CRLF)와 CI(LF)에서 같은 결과가 나오게 줄바꿈을 맞춘다
writeFileSync(out, bundle.replace(/\r\n/g, '\n'), 'utf8');

const db = new PGlite();
await db.exec(SUPABASE_MOCK);
await db.exec(bundle);
const { rows } = await db.query<{ n: number }>('select count(*)::int as n from facilities');
console.log(`✔ ${out}`);
console.log(`✔ 시험 적용 성공 (시설 ${rows[0].n}곳)`);
