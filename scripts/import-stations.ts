// 공공데이터 역 CSV → supabase/004_stations.sql (수도권 역만)
// 실행: npm run stations:sql            (data/raw 폴더의 CSV 파일을 자동으로 찾음)
//      npm run stations:sql -- 파일경로   (파일을 직접 지정)
// 결과 파일을 Supabase SQL Editor 에 붙여넣고 Run 하면 역 검색에 쓰인다.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { decodeCsvBytes, importStationsCsv, stationsToSql } from '../packages/shared/src';

const ROOT = join(import.meta.dirname, '..');
const RAW = join(ROOT, 'data', 'raw');
const OUT = join(ROOT, 'supabase', '004_stations.sql');

function pickFile(): string {
  const arg = process.argv[2];
  if (arg) return arg;
  let files: string[] = [];
  try {
    files = readdirSync(RAW).filter((f) => f.toLowerCase().endsWith('.csv'));
  } catch {
    // 폴더 없음
  }
  if (files.length === 0) {
    console.error('data/raw 폴더에 CSV 파일이 없습니다. docs/키-발급-가이드.md 4장대로 역 데이터를 받아 넣으세요.');
    process.exit(1);
  }
  const station = files.find((f) => f.includes('역사') || f.includes('도시철도')) ?? files[0];
  return join(RAW, station);
}

const file = pickFile();
console.log(`읽는 파일: ${file}`);
const result = importStationsCsv(decodeCsvBytes(readFileSync(file)));

if (result.fileErrors.length) {
  for (const e of result.fileErrors) console.error(`✘ ${e}`);
  process.exit(1);
}

writeFileSync(OUT, stationsToSql(result.stations));
console.log(`✔ 수도권 역 ${result.stations.length}곳 → supabase/004_stations.sql`);
console.log(`  수도권 밖이라 뺀 역: ${result.outsideMetro}곳`);
if (result.invalid.length) {
  console.log(`  좌표 문제로 뺀 줄: ${result.invalid.length}개`);
  for (const line of result.invalid.slice(0, 10)) console.log(`   - ${line}`);
  if (result.invalid.length > 10) console.log(`   … 외 ${result.invalid.length - 10}개`);
}
