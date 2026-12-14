import { describe, expect, it } from 'vitest';

import { facilityHighlights } from './labels';
import { SAMPLE_FACILITIES } from './sample';

const base = SAMPLE_FACILITIES[0];
const make = (patch: Partial<typeof base>) => ({
  ...base,
  is24h: false,
  springWater: false,
  bathTypes: [],
  saunaRooms: [],
  amenities: [],
  hasPrivateBath: false,
  parkingAvailable: false,
  parkingFree: false,
  ...patch,
});

describe('카드 대표 특징', () => {
  it('중요한 순서대로 최대 3개', () => {
    const f = make({ is24h: true, springWater: true, bathTypes: ['outdoor'], amenities: ['sleeping_room'] });
    expect(facilityHighlights(f)).toEqual(['24시간', '온천수', '노천탕']);
    expect(facilityHighlights(f, 5)).toEqual(['24시간', '온천수', '노천탕', '수면실']);
  });

  it('특징이 없으면 빈 목록, 유료 주차는 넣지 않음', () => {
    expect(facilityHighlights(make({}))).toEqual([]);
    expect(facilityHighlights(make({ parkingAvailable: true, parkingFree: false }))).toEqual([]);
    expect(facilityHighlights(make({ parkingAvailable: true, parkingFree: true }))).toEqual(['무료 주차']);
  });

  it('샘플 시설은 대부분 특징이 하나 이상 있다', () => {
    const withAny = SAMPLE_FACILITIES.filter((f) => facilityHighlights(f).length > 0);
    expect(withAny.length).toBeGreaterThan(SAMPLE_FACILITIES.length / 2);
  });
});
