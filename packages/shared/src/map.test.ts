import { describe, expect, it } from 'vitest';

import { SEOUL_CITY_HALL, type Bounds } from './geo';
import {
  boundsFromView,
  boundsOf,
  clusterFacilities,
  clusterLabel,
  facilitiesInBounds,
  padBounds,
  pinStyle,
  project,
  shouldOfferResearch,
  unproject,
  zoomToFit,
  type MapCluster,
} from './map';
import { SAMPLE_FACILITIES } from './sample';

const byId = (id: string) => SAMPLE_FACILITIES.find((f) => f.id === id)!;
const SCREEN = { width: 390, height: 700 };

describe('좌표 ↔ 픽셀', () => {
  it('project 와 unproject 는 서로 되돌린다', () => {
    for (const z of [8, 14, 18]) {
      const back = unproject(project(SEOUL_CITY_HALL, z), z);
      expect(back.lat).toBeCloseTo(SEOUL_CITY_HALL.lat, 8);
      expect(back.lng).toBeCloseTo(SEOUL_CITY_HALL.lng, 8);
    }
  });

  it('확대 수준이 1 오르면 픽셀 거리가 2배', () => {
    const a = project(SEOUL_CITY_HALL, 10);
    const b = project(SEOUL_CITY_HALL, 11);
    expect(b.x / a.x).toBeCloseTo(2, 10);
  });

  it('화면 영역은 가운데를 감싸고, 확대할수록 좁아진다', () => {
    const wide = boundsFromView(SEOUL_CITY_HALL, 12, SCREEN);
    const narrow = boundsFromView(SEOUL_CITY_HALL, 15, SCREEN);
    expect(wide.south).toBeLessThan(SEOUL_CITY_HALL.lat);
    expect(wide.north).toBeGreaterThan(SEOUL_CITY_HALL.lat);
    expect(narrow.north - narrow.south).toBeLessThan(wide.north - wide.south);
    // 세로가 더 긴 화면이면 위도 범위(km)가 경도 범위(km)보다 넓다
    const latKm = (narrow.north - narrow.south) * 111;
    const lngKm = (narrow.east - narrow.west) * 111 * Math.cos((SEOUL_CITY_HALL.lat * Math.PI) / 180);
    expect(latKm / lngKm).toBeCloseTo(700 / 390, 1);
  });

  it('zoomToFit 결과 영역이 실제로 화면에 들어간다', () => {
    const b = boundsOf(SAMPLE_FACILITIES)!;
    const z = zoomToFit(b, SCREEN);
    const view = boundsFromView({ lat: (b.north + b.south) / 2, lng: (b.east + b.west) / 2 }, z, SCREEN);
    expect(view.north).toBeGreaterThanOrEqual(b.north);
    expect(view.south).toBeLessThanOrEqual(b.south);
    expect(view.west).toBeLessThanOrEqual(b.west);
    expect(view.east).toBeGreaterThanOrEqual(b.east);
    // 한 단계 더 확대하면 안 들어간다 (가장 큰 확대 수준)
    const tighter = boundsFromView({ lat: (b.north + b.south) / 2, lng: (b.east + b.west) / 2 }, z + 1, {
      width: SCREEN.width - 80,
      height: SCREEN.height - 80,
    });
    const fits =
      tighter.north >= b.north && tighter.south <= b.south && tighter.west <= b.west && tighter.east >= b.east;
    expect(fits).toBe(false);
  });

  it('boundsOf 는 빈 목록이면 null, padBounds 는 사방으로 넓힌다', () => {
    expect(boundsOf([])).toBeNull();
    const b: Bounds = { south: 37, north: 38, west: 126, east: 128 };
    expect(padBounds(b, 0.1)).toEqual({ south: 36.9, north: 38.1, west: 125.8, east: 128.2 });
  });
});

describe('이 지역 재검색', () => {
  const searched: Bounds = { south: 37.5, north: 37.6, west: 126.9, east: 127.0 };
  const shift = (dLat: number, dLng: number): Bounds => ({
    south: searched.south + dLat,
    north: searched.north + dLat,
    west: searched.west + dLng,
    east: searched.east + dLng,
  });

  it('조금 움직이면 버튼을 안 보인다', () => {
    expect(shouldOfferResearch(searched, searched)).toBe(false);
    expect(shouldOfferResearch(searched, shift(0.02, -0.02))).toBe(false);
  });

  it('화면의 25% 넘게 움직이면 보인다', () => {
    expect(shouldOfferResearch(searched, shift(0.03, 0))).toBe(true);
    expect(shouldOfferResearch(searched, shift(0, -0.03))).toBe(true);
  });

  it('많이 축소하면 보인다', () => {
    expect(shouldOfferResearch(searched, padBounds(searched, 0.5))).toBe(true); // 넓이 4배
    expect(shouldOfferResearch(searched, padBounds(searched, 0.1))).toBe(false); // 넓이 1.44배
  });

  it('검색한 영역 안에서 확대만 하면 안 보이고, 영역 밖으로 걸치면서 많이 확대하면 보인다', () => {
    expect(shouldOfferResearch(searched, padBounds(searched, -0.3))).toBe(false);
    const zoomedOutside: Bounds = { south: 37.59, north: 37.62, west: 126.95, east: 126.98 };
    expect(shouldOfferResearch(searched, zoomedOutside)).toBe(true);
  });
});

describe('핀', () => {
  const noon = new Date('2026-12-15T12:00:00+09:00');

  it('첫 번째 카테고리 색을 쓴다', () => {
    const f = byId('s01');
    expect(pinStyle(f, noon).color).toMatch(/^#[0-9A-F]{6}$/i);
  });

  it('임시 휴무 시설은 흐리게, 영업 중이면 또렷하게', () => {
    expect(pinStyle(byId('s14'), noon).dimmed).toBe(true); // 2026-12-10 ~ 2027-01-10 임시 휴무
    const open = SAMPLE_FACILITIES.find((f) => f.is24h)!;
    expect(pinStyle(open, noon).dimmed).toBe(false);
  });

  it('묶음 글자는 99+ 까지', () => {
    expect(clusterLabel(7)).toBe('7');
    expect(clusterLabel(120)).toBe('99+');
  });
});

describe('핀 묶기', () => {
  const total = (markers: ReturnType<typeof clusterFacilities>) =>
    markers.reduce((s, m) => s + (m.kind === 'cluster' ? m.count : 1), 0);

  it('어떤 확대 수준에서도 시설 수가 빠지거나 겹치지 않는다', () => {
    for (const z of [8, 10, 12, 14, 16, 18]) {
      const markers = clusterFacilities(SAMPLE_FACILITIES, z);
      expect(total(markers), `zoom ${z}`).toBe(SAMPLE_FACILITIES.length);
      const ids = markers.flatMap((m) => (m.kind === 'cluster' ? m.facilityIds : [m.facility.id]));
      expect(new Set(ids).size).toBe(SAMPLE_FACILITIES.length);
    }
  });

  it('멀리서 보면 묶이고, 확대하면 풀린다', () => {
    const far = clusterFacilities(SAMPLE_FACILITIES, 8);
    const near = clusterFacilities(SAMPLE_FACILITIES, 18);
    expect(far.length).toBeLessThan(SAMPLE_FACILITIES.length / 2);
    expect(far.some((m) => m.kind === 'cluster')).toBe(true);
    expect(near).toHaveLength(SAMPLE_FACILITIES.length);
    expect(near.every((m) => m.kind === 'pin')).toBe(true);
  });

  // 확대 수준이 1 오르면 칸이 정확히 4등분되므로 (칸이 겹치지 않고 포개짐) 항상 성립한다
  it('확대할수록 표시 개수가 줄지 않는다', () => {
    let prev = 0;
    for (let z = 6; z <= 16; z++) {
      const n = clusterFacilities(SAMPLE_FACILITIES, z).length;
      expect(n, `zoom ${z}`).toBeGreaterThanOrEqual(prev);
      prev = n;
    }
  });

  it('묶음 위치는 묶인 시설의 가운데이고, 영역이 시설을 모두 감싼다', () => {
    const cluster = clusterFacilities(SAMPLE_FACILITIES, 9).find(
      (m): m is MapCluster => m.kind === 'cluster',
    )!;
    const members = cluster.facilityIds.map(byId);
    expect(facilitiesInBounds(members, cluster.bounds)).toHaveLength(members.length);
    expect(cluster.position.lat).toBeGreaterThanOrEqual(cluster.bounds.south);
    expect(cluster.position.lat).toBeLessThanOrEqual(cluster.bounds.north);
  });

  it('같은 입력이면 묶음 id 가 같다 (마커가 깜빡이지 않게)', () => {
    const ids = (z: number) =>
      clusterFacilities(SAMPLE_FACILITIES, z)
        .filter((m) => m.kind === 'cluster')
        .map((m) => (m as MapCluster).id);
    expect(ids(11)).toEqual(ids(11));
  });

  it('빈 목록이면 빈 결과', () => {
    expect(clusterFacilities([], 10)).toEqual([]);
  });
});

describe('영역 안 시설', () => {
  it('서울 시청 주변 화면 안 시설만 고른다', () => {
    const view = boundsFromView(SEOUL_CITY_HALL, 13, SCREEN);
    const inside = facilitiesInBounds(SAMPLE_FACILITIES, view);
    expect(inside.length).toBeGreaterThan(0);
    expect(inside.length).toBeLessThan(SAMPLE_FACILITIES.length);
    for (const f of inside) {
      expect(f.lat).toBeGreaterThanOrEqual(view.south);
      expect(f.lng).toBeLessThanOrEqual(view.east);
    }
  });
});
