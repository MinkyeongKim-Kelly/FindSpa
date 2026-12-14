import { describe, expect, it } from 'vitest';

import {
  applyFilter,
  countActiveFilters,
  EMPTY_FILTER,
  sortFacilities,
  suggestRelaxations,
  type FilterState,
} from './filter';
import { SEOUL_CITY_HALL } from './geo';
import { ALL_SAMPLE_FACILITIES, SAMPLE_FACILITIES } from './sample';
import { getSuggestions, matchesKeyword } from './search';
import { SAMPLE_STATIONS } from './sample';

const ctx = { origin: SEOUL_CITY_HALL, now: new Date('2026-12-15T12:00:00+09:00') };
const ids = (list: { id: string }[]) => list.map((f) => f.id).sort();
const run = (partial: Partial<FilterState>) =>
  applyFilter(SAMPLE_FACILITIES, { ...EMPTY_FILTER, ...partial }, ctx);

describe('샘플 데이터', () => {
  it('30곳 중 초안 1곳은 숨긴다', () => {
    expect(ALL_SAMPLE_FACILITIES).toHaveLength(30);
    expect(SAMPLE_FACILITIES).toHaveLength(29);
    expect(SAMPLE_FACILITIES.find((f) => f.id === 's15')).toBeUndefined();
  });

  it('모든 시설에 필수 항목이 있다', () => {
    for (const f of ALL_SAMPLE_FACILITIES) {
      expect(f.name, f.id).toBeTruthy();
      expect(f.categories.length, f.id).toBeGreaterThan(0);
      expect(f.weeklyHours, f.id).toHaveLength(7);
      expect(f.prices.length, f.id).toBeGreaterThan(0);
      expect(f.photos.filter((p) => p.isMain), f.id).toHaveLength(1);
    }
  });
});

describe('필터', () => {
  it('필터가 없으면 전부', () => {
    expect(run({})).toHaveLength(29);
  });

  it('같은 그룹은 OR: 온천 또는 가족탕', () => {
    expect(ids(run({ categories: ['hot_spring', 'private_bath'] }))).toEqual(
      ['s07', 's17', 's22', 's23', 's24', 's26', 's29', 's30'].sort(),
    );
  });

  it('다른 그룹은 AND: 온천 그리고 키즈존', () => {
    expect(ids(run({ categories: ['hot_spring'], amenities: ['kids'] }))).toEqual(['s24']);
  });

  it('24시간', () => {
    const r = run({ open: '24h' });
    expect(r.every((f) => f.is24h)).toBe(true);
    // 사당(s14)은 24시간이지만 임시 휴무여도 24시간 필터에는 걸린다
    expect(ids(r)).toContain('s14');
  });

  it('영업 중은 임시 휴무·정기 휴무를 뺀다', () => {
    const r = ids(run({ open: 'open_now' }));
    expect(r).not.toContain('s14'); // 임시 휴무
    expect(r).not.toContain('s07'); // 화요일 휴무
    expect(r).toContain('s01');
  });

  it('가격대', () => {
    expect(run({ priceMin: 40000 }).every((f) => f.baseAdultPrice >= 40000)).toBe(true);
    expect(ids(run({ priceMin: 40000 }))).toEqual(['s16', 's26', 's29']);
  });

  it('탕·시설: 온천수와 불한증막은 서로 다른 항목에서 찾는다', () => {
    expect(run({ baths: ['spring_water'] }).every((f) => f.springWater)).toBe(true);
    expect(run({ baths: ['bulhanjeungmak'] }).every((f) => f.saunaRooms.includes('bulhanjeungmak'))).toBe(true);
  });

  it('편의시설: 주차는 주차 가능 여부로', () => {
    expect(run({ amenities: ['parking'] }).every((f) => f.parkingAvailable)).toBe(true);
  });

  it('이용 정책: 확인 필요는 허용으로 보지 않는다', () => {
    expect(run({ policies: ['tattoo_ok'] }).every((f) => f.tattooPolicy === 'allowed')).toBe(true);
  });

  it('거리: 서울 시청 반경', () => {
    expect(ids(run({ maxDistance: 1000 }))).toEqual([]);
    expect(ids(run({ maxDistance: 2000 }))).toEqual(['s01', 's11']); // 약 1.7km, 1.5km
  });

  it('적용 개수', () => {
    expect(countActiveFilters(EMPTY_FILTER)).toBe(0);
    expect(
      countActiveFilters({ ...EMPTY_FILTER, categories: ['spa', 'hot_spring'], open: '24h', priceMax: 10000 }),
    ).toBe(4);
  });
});

describe('0건일 때 해제 제안', () => {
  it('결과가 많이 늘어나는 조건부터 제안', () => {
    const filter: FilterState = { ...EMPTY_FILTER, categories: ['hotel_spa'], policies: ['pet_ok'] };
    expect(applyFilter(SAMPLE_FACILITIES, filter, ctx)).toHaveLength(0);
    const s = suggestRelaxations(SAMPLE_FACILITIES, filter, ctx);
    expect(s[0]).toMatchObject({ group: 'policies', label: '이용 정책' });
    expect(s[0].count).toBe(3);
  });
});

describe('정렬', () => {
  it('거리순: 서울 시청에서 가까운 순', () => {
    const r = sortFacilities(SAMPLE_FACILITIES, 'distance', SEOUL_CITY_HALL);
    expect(r.slice(0, 2).map((f) => f.id)).toEqual(['s11', 's01']);
  });

  it('가격 낮은순', () => {
    const r = sortFacilities(SAMPLE_FACILITIES, 'price', SEOUL_CITY_HALL);
    for (let i = 1; i < r.length; i++) {
      expect(r[i].baseAdultPrice).toBeGreaterThanOrEqual(r[i - 1].baseAdultPrice);
    }
  });
});

describe('검색', () => {
  it('시설명·주소·역 이름으로 찾는다', () => {
    const find = (q: string) => ids(SAMPLE_FACILITIES.filter((f) => matchesKeyword(f, q)));
    expect(find('불가마')).toEqual(['s01']);
    expect(find('마포구')).toEqual(['s03']);
    expect(find('강남역')).toEqual(['s02']);
    expect(find('강남')).toContain('s02');
  });

  it('자동완성: 시설, 역, 지역을 함께 보여준다', () => {
    const s = getSuggestions('부평', SAMPLE_FACILITIES, SAMPLE_STATIONS);
    expect(s.map((x) => x.type)).toEqual(['facility', 'station', 'region', 'region', 'region']);
    expect(s[1]).toMatchObject({ type: 'station', label: '부평역' });
  });

  it('빈 검색어는 제안 없음', () => {
    expect(getSuggestions('  ', SAMPLE_FACILITIES, SAMPLE_STATIONS)).toEqual([]);
  });
});
