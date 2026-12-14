import { describe, expect, it } from 'vitest';

import { getOpenStatus, isOpenNow } from './openStatus';
import { ALL_SAMPLE_FACILITIES } from './sample';

const bySlug = (slug: string) => {
  const f = ALL_SAMPLE_FACILITIES.find((x) => x.id === slug);
  if (!f) throw new Error(slug);
  return f;
};

/** 한국 시간으로 날짜·시각을 만든다. 2026-12-14 는 월요일 */
const kst = (date: string, time: string) => new Date(`${date}T${time}:00+09:00`);
const MON = '2026-12-14';
const TUE = '2026-12-15';
const SAT = '2026-12-19';
const SUN = '2026-12-20';

describe('기본 영업시간', () => {
  const f = bySlug('s05'); // 05:00~22:00, 입장 마감 30분 전, 휴무 없음

  it('오픈 전에는 영업 종료와 오픈 시각', () => {
    expect(getOpenStatus(f, kst(TUE, '04:30'))).toEqual({
      state: 'closed',
      label: '영업 종료',
      detail: '05:00 오픈',
    });
  });

  it('영업 중', () => {
    const s = getOpenStatus(f, kst(TUE, '12:00'));
    expect(s.state).toBe('open');
    expect(s.detail).toBe('22:00 마감');
  });

  it('마감 30분 전부터 입장 마감', () => {
    expect(getOpenStatus(f, kst(TUE, '21:29')).state).toBe('open');
    expect(getOpenStatus(f, kst(TUE, '21:30')).state).toBe('entry_closed');
    expect(isOpenNow(f, kst(TUE, '21:45'))).toBe(false);
  });

  it('마감 후에는 내일 오픈 안내', () => {
    expect(getOpenStatus(f, kst(TUE, '22:00'))).toMatchObject({
      state: 'closed',
      detail: '내일 05:00 오픈',
    });
  });
});

describe('정기 휴무', () => {
  const f = bySlug('s03'); // 월요일 휴무, 05:30~20:00

  it('휴무일에는 오늘 휴무와 다음 영업일', () => {
    expect(getOpenStatus(f, kst(MON, '10:00'))).toEqual({
      state: 'day_off',
      label: '오늘 휴무',
      detail: '내일 05:30 오픈',
    });
  });

  it('휴무 전날 마감 후에는 휴무일을 건너뛴 요일 안내', () => {
    expect(getOpenStatus(f, kst(SUN, '21:00')).detail).toBe('화요일 05:30 오픈');
  });
});

describe('자정을 넘기는 영업', () => {
  const f = bySlug('s06'); // 06:00~02:00

  it('새벽 1시는 전날 영업의 연장', () => {
    const s = getOpenStatus(f, kst(TUE, '01:00'));
    expect(s.state).toBe('open');
    expect(s.detail).toBe('02:00 마감');
  });

  it('새벽 3시는 영업 종료', () => {
    expect(getOpenStatus(f, kst(TUE, '03:00'))).toMatchObject({
      state: 'closed',
      detail: '06:00 오픈',
    });
  });

  it('밤 11시는 새벽 마감 안내', () => {
    expect(getOpenStatus(f, kst(TUE, '23:00')).detail).toBe('새벽 02:00 마감');
  });
});

describe('자정 마감', () => {
  const f = bySlug('s09'); // 05:00~00:00, 입장 마감 60분 전

  it('밤 10시는 영업 중, 24:00 마감', () => {
    expect(getOpenStatus(f, kst(TUE, '22:00'))).toMatchObject({ state: 'open', detail: '24:00 마감' });
  });

  it('밤 11시 30분은 입장 마감', () => {
    expect(getOpenStatus(f, kst(TUE, '23:30')).state).toBe('entry_closed');
  });

  it('새벽 0시 30분은 영업 종료', () => {
    expect(getOpenStatus(f, kst(TUE, '00:30')).state).toBe('closed');
  });
});

describe('주말 영업시간', () => {
  const f = bySlug('s10'); // 평일 10:00~22:00, 주말 09:00~23:00

  it('토요일 9시 30분은 영업 중', () => {
    expect(isOpenNow(f, kst(SAT, '09:30'))).toBe(true);
  });

  it('화요일 9시 30분은 오픈 전', () => {
    expect(isOpenNow(f, kst(TUE, '09:30'))).toBe(false);
  });
});

describe('24시간·임시 휴무·폐업', () => {
  it('24시간 시설은 언제나 영업 중', () => {
    expect(getOpenStatus(bySlug('s01'), kst(MON, '03:00'))).toEqual({
      state: 'open',
      label: '영업 중',
      detail: '24시간',
    });
  });

  it('임시 휴무 기간에는 24시간 시설도 휴무', () => {
    const s = getOpenStatus(bySlug('s14'), kst(MON, '12:00'));
    expect(s.state).toBe('temporarily_closed');
    expect(s.detail).toBe('01/10까지 · 내부 수리');
  });

  it('임시 휴무가 끝나면 영업 중', () => {
    expect(getOpenStatus(bySlug('s14'), kst('2027-01-11', '12:00')).state).toBe('open');
  });

  it('폐업', () => {
    const f = { ...bySlug('s01'), operatingStatus: 'closed_permanently' as const };
    expect(getOpenStatus(f).state).toBe('permanently_closed');
  });
});

describe('시간대', () => {
  it('기기 시간대와 상관없이 한국 시간으로 계산', () => {
    // UTC 2026-12-14 15:30 = KST 2026-12-15(화) 00:30
    const f = bySlug('s06');
    expect(getOpenStatus(f, new Date('2026-12-14T15:30:00Z')).state).toBe('open');
  });
});
