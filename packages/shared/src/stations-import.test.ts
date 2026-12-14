import { describe, expect, it } from 'vitest';

import { createTestDb } from './test-db';
import { importStationsCsv, isMetroArea, stationsToSql } from './stations-import';

// 실제 공공데이터 CSV 와 같은 칸 구성 (일부 칸만)
const CSV = [
  '역사명,노선번호,노선명,영문역사명,환승역구분,역위도,역경도,운영기관명,역사도로명주소,데이터기준일자',
  '서울역,S1101,1호선,Seoul Station,환승역,37.554648,126.972559,한국철도공사,서울특별시 중구 한강대로 405,2026-01-01',
  '부평,S1101,1호선,Bupyeong,환승역,37.489493,126.724837,한국철도공사,인천광역시 부평구 광장로 16,2026-01-01',
  '수원,S1101,1호선,Suwon,환승역,37.266,127.000,한국철도공사,경기도 수원시 팔달구 덕영대로 924,2026-01-01',
  '서면,S2201,부산 1호선,Seomyeon,환승역,35.157,129.059,부산교통공사,부산광역시 부산진구 중앙대로 730,2026-01-01',
  '"따옴표, 역",S1102,2호선,X,일반역,37.5,127.0,서울교통공사,,2026-01-01',
  '좌표없음,S1102,2호선,X,일반역,,,서울교통공사,서울특별시 어딘가,2026-01-01',
  '서울역,S1101,1호선,Seoul Station,환승역,37.554648,126.972559,한국철도공사,서울특별시 중구 한강대로 405,2026-01-01',
].join('\r\n');

describe('importStationsCsv', () => {
  it('수도권 역만 남기고, 좌표 없는 줄·중복은 뺀다', () => {
    const r = importStationsCsv(CSV);
    expect(r.fileErrors).toEqual([]);
    expect(r.stations.map((s) => s.name)).toEqual(['따옴표, 역', '부평', '서울역', '수원']);
    expect(r.outsideMetro).toBe(1);
    expect(r.invalid).toEqual(['7줄: 좌표없음 좌표가 없거나 한국 범위가 아님']);
    expect(r.stations.find((s) => s.name === '서울역')).toEqual({ name: '서울역', line: '1호선', lat: 37.554648, lng: 126.972559 });
  });

  it('필요한 칸이 없으면 파일 오류', () => {
    expect(importStationsCsv('이름,주소\n가,나').fileErrors[0]).toContain('역사명');
  });

  it('주소가 없으면 좌표로 수도권 판단', () => {
    expect(isMetroArea('', 37.5, 127.0)).toBe(true);
    expect(isMetroArea('', 35.1, 129.0)).toBe(false);
    expect(isMetroArea('경기도 가평군', 37.8, 127.5)).toBe(true);
    expect(isMetroArea('강원특별자치도 춘천시', 37.88, 127.72)).toBe(false);
  });
});

describe('stationsToSql', () => {
  it('DB 에 넣고 다시 실행해도 안전하며, 같은 역은 좌표만 고친다', async () => {
    const { stations } = importStationsCsv(CSV);
    const sql = stationsToSql(stations);
    const db = await createTestDb();
    const count = async () => (await db.query<{ v: number }>('select count(*)::int v from stations')).rows[0].v;
    await db.exec(sql);
    const once = await count();
    await db.exec(sql);
    expect(await count()).toBe(once); // 다시 실행해도 늘지 않음
    const names = await db.query<{ name: string }>(`select name from stations where name in ('따옴표, 역', '부평', '서울역', '수원')`);
    expect(new Set(names.rows.map((r) => r.name)).size).toBe(4);
    // 샘플에 이미 있던 서울역(1호선)은 새 좌표로 바뀐다
    const seoul = await db.query<{ lat: number }>(`select lat from stations where name = '서울역' and line = '1호선'`);
    expect(seoul.rows[0].lat).toBe(37.554648);
    await db.close();
    // PC 안 DB 를 새로 만드느라 다른 테스트와 함께 돌면 오래 걸린다 (다른 DB 테스트와 같은 방식)
  }, 60_000);
});
