// 샘플 데이터 JSON → Supabase 시드 SQL 변환
// 실행: npm run seed:sql   →  supabase/002_seed_sample.sql 생성
// 결과 파일을 Supabase SQL Editor 에 붙여넣고 Run 하면 샘플 시설이 들어간다.
// 다시 실행해도 안전함 (기존 샘플을 지우고 새로 넣음).

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  ALL_SAMPLE_FACILITIES,
  RAW_SAMPLE_FACILITIES,
  SAMPLE_STATIONS,
  type Facility,
} from '../packages/shared/src';

const q = (v: string | null | undefined) => (v == null ? 'null' : `'${v.replace(/'/g, "''")}'`);
const n = (v: number | null | undefined) => (v == null ? 'null' : String(v));
const b = (v: boolean | null | undefined) => (v == null ? 'null' : v ? 'true' : 'false');
const arr = (vs: string[], type: string) =>
  vs.length ? `array[${vs.map(q).join(', ')}]::${type}[]` : `'{}'::${type}[]`;

function facilityInsert(f: Facility, slug: string): string {
  const cols: [string, string][] = [
    ['slug', q(slug)],
    ['name', q(f.name)],
    ['categories', arr(f.categories, 'facility_category')],
    ['summary', q(f.summary)],
    ['phone', q(f.phone)],
    ['website', q(f.website)],
    ['address', q(f.address)],
    ['lat', n(f.lat)],
    ['lng', n(f.lng)],
    ['nearest_station', q(f.nearestStation)],
    ['station_walk_min', n(f.stationWalkMin)],
    ['parking_available', b(f.parkingAvailable)],
    ['parking_free', b(f.parkingFree)],
    ['is_24h', b(f.is24h)],
    ['last_entry_minutes', n(f.lastEntryMinutes)],
    ['holiday_note', q(f.holidayNote)],
    ['base_adult_price', n(f.baseAdultPrice)],
    ['bath_types', arr(f.bathTypes, 'text')],
    ['spring_water', b(f.springWater)],
    ['water_type', q(f.waterType)],
    ['sauna_rooms', arr(f.saunaRooms, 'text')],
    ['has_private_bath', b(f.hasPrivateBath)],
    ['amenities', arr(f.amenities, 'text')],
    ['tattoo_policy', q(f.tattooPolicy)],
    ['pet_policy', q(f.petPolicy)],
    ['overnight_policy', q(f.overnightPolicy)],
    ['gender_separated', b(f.genderSeparated)],
    ['mixed_bath', b(f.mixedBath)],
    ['age_limit', q(f.ageLimit)],
    ['data_source', q(f.dataSource)],
    ['prices_checked_at', q(f.pricesCheckedAt)],
    ['hours_checked_at', q(f.hoursCheckedAt)],
    ['last_verified_at', q(f.lastVerifiedAt)],
    ['review_status', q(f.reviewStatus)],
    ['operating_status', q(f.operatingStatus)],
  ];
  return `insert into facilities (${cols.map((c) => c[0]).join(', ')})\nvalues (${cols
    .map((c) => c[1])
    .join(', ')});`;
}

const lines: string[] = [
  '-- 자동 생성 파일입니다. 직접 고치지 말고 data/sample-facilities.json 을 고친 뒤',
  '-- npm run seed:sql 로 다시 만드세요.',
  '-- 사용법: Supabase SQL Editor 에 전체를 붙여넣고 Run (001_schema.sql 실행 후)',
  '',
  'begin;',
  '',
  "delete from facilities where data_source = 'sample';",
  '',
];

ALL_SAMPLE_FACILITIES.forEach((f, i) => {
  const slug = RAW_SAMPLE_FACILITIES[i].slug;
  const ref = `(select id from facilities where slug = ${q(slug)})`;
  lines.push(`-- ${slug} ${f.name}`, facilityInsert(f, slug));

  f.weeklyHours.forEach((h, day) => {
    if (!h) return;
    lines.push(
      `insert into business_hours (facility_id, day_of_week, open_time, close_time) values (${ref}, ${day}, ${q(h.open)}, ${q(h.close)});`,
    );
  });
  for (const c of f.closures) {
    lines.push(
      `insert into closures (facility_id, start_date, end_date, reason) values (${ref}, ${q(c.start)}, ${q(c.end)}, ${q(c.reason)});`,
    );
  }
  f.prices.forEach((p, order) => {
    lines.push(
      `insert into prices (facility_id, audience, time_slot, label, amount, sort_order) values (${ref}, ${q(p.audience)}, ${q(p.slot)}, ${q(p.label)}, ${p.amount}, ${order});`,
    );
  });
  f.photos.forEach((p, order) => {
    lines.push(
      `insert into photos (facility_id, url, tag, is_main, source, sort_order) values (${ref}, ${q(p.url)}, ${q(p.tag)}, ${b(p.isMain)}, '예시 사진 (Unsplash)', ${order});`,
    );
  });
  lines.push('');
});

lines.push('-- 개발용 역 (공공데이터를 넣으면 이 목록은 덮어써도 됨)');
for (const s of SAMPLE_STATIONS) {
  lines.push(
    `insert into stations (name, line, lat, lng) values (${q(s.name)}, ${q(s.line)}, ${s.lat}, ${s.lng}) on conflict (name, line) do nothing;`,
  );
}
lines.push('', 'commit;', '');

const out = join(import.meta.dirname, '..', 'supabase', '002_seed_sample.sql');
writeFileSync(out, lines.join('\n'), 'utf8');
console.log(`생성 완료: ${out} (시설 ${ALL_SAMPLE_FACILITIES.length}곳, 역 ${SAMPLE_STATIONS.length}곳)`);
