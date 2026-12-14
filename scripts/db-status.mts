// 실제 Supabase DB 가 제대로 설치됐는지 공개 키로 확인한다 (관리자 권한 없이, 앱과 같은 조건).
// 실행: npm run db:status   (apps/mobile/.env 의 주소·공개 키를 읽음)
// - 테이블이 있고 앱에 보일 시설·역·공지를 읽을 수 있는지
// - 초안 시설(샘플 s15)은 안 보이는지
// - 로그인 안 한 사람은 공지·시설·제보를 쓸 수 없는지 (DB 접근 규칙)

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { fetchFacilities, fetchNotices, fetchStations } from '../packages/shared/src/db';

const envFile = join(import.meta.dirname, '../apps/mobile/.env');
const env = Object.fromEntries(
  readFileSync(envFile, 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const url = env.EXPO_PUBLIC_SUPABASE_URL;
const key = env.EXPO_PUBLIC_SUPABASE_KEY;
if (!url || !key) {
  console.error('apps/mobile/.env 에 EXPO_PUBLIC_SUPABASE_URL 과 EXPO_PUBLIC_SUPABASE_KEY 를 넣어 주세요.');
  process.exit(1);
}
if (key.startsWith('sb_secret_') || key.includes('service_role')) {
  console.error('⚠️ 비밀 키가 들어 있습니다. 공개(publishable) 키로 바꾸세요. 비밀 키는 앱에 넣으면 안 됩니다.');
  process.exit(1);
}

const cfg = { url, key };
let failed = 0;
const ok = (m: string) => console.log(`✔ ${m}`);
const bad = (m: string) => {
  failed++;
  console.log(`✘ ${m}`);
};

try {
  const fs = await fetchFacilities(cfg);
  if (fs.length > 0) ok(`시설 ${fs.length}곳 읽기 (앱에 보이는 것만)`);
  else bad('시설이 0곳입니다. setup_all.sql 을 실행했는지 확인하세요');
  if (fs.some((f) => f.name.includes('천호 대중탕'))) bad('초안 시설(천호 대중탕)이 보입니다 — 접근 규칙 확인 필요');
  else ok('초안 시설은 숨겨짐');
} catch (e) {
  const msg = String(e);
  bad(msg.includes('PGRST205') ? '시설 테이블이 없습니다. SQL Editor 에서 setup_all.sql 을 실행하세요' : `시설 읽기 실패: ${msg}`);
}

for (const [label, run] of [
  ['역', () => fetchStations(cfg)],
  ['게시된 공지', () => fetchNotices(cfg)],
] as const) {
  try {
    ok(`${label} ${(await run()).length}개 읽기`);
  } catch (e) {
    bad(`${label} 읽기 실패: ${String(e).slice(0, 120)}`);
  }
}

// 로그인 안 한 사람의 쓰기는 거절돼야 한다 (거절되면 아무것도 저장되지 않음)
for (const [table, body] of [
  ['notices', { title: '점검', body: '점검', is_published: true }],
  ['facilities', { name: '점검' }],
  ['reports', { facility_id: '00000000-0000-0000-0000-000000000000', field: '기타', content: '점검용' }],
] as const) {
  const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/${table}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(body),
  });
  if (res.ok) bad(`로그인 없이 ${table} 에 쓰기가 됐습니다 — 접근 규칙 확인 필요`);
  else ok(`로그인 없이 ${table} 쓰기 거절 (${res.status})`);
}

console.log(failed ? `\n문제 ${failed}개` : '\n모두 정상입니다');
process.exit(failed ? 1 : 0);
