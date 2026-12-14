// 지도 표시 규칙 (기능정의서 F-01, 5장 "지도 표시 규칙").
// 지도 SDK(네이버)와 상관없는 계산만 모아 둔다. 지도 SDK 를 바꿔도 이 파일은 그대로 쓴다.
// - 핀 색상·흐리게 표시
// - 확대 수준에 따라 핀 묶기(클러스터)
// - 화면 영역 계산, "이 지역 재검색" 버튼을 보일지 판단

import { isInBounds, type Bounds } from './geo';
import { CATEGORY_COLOR } from './labels';
import { getOpenStatus, isDimmed } from './openStatus';
import type { Facility, LatLng } from './types';

/** 지도 타일 한 장의 크기 (웹 메르카토르, 네이버·카카오·구글 공통) */
const TILE = 256;
/** 이 확대 수준부터는 묶지 않고 모든 핀을 따로 보여 준다 */
export const MAX_CLUSTER_ZOOM = 16;
/** 처음 지도를 열 때 확대 수준 (동네 몇 개가 보이는 정도) */
export const DEFAULT_ZOOM = 14;
export const MIN_ZOOM = 6;
export const MAX_ZOOM = 19;

// ── 좌표 ↔ 화면 픽셀 (웹 메르카토르) ──────────────────────────

export interface Point {
  x: number;
  y: number;
}

/** 위도·경도 → 확대 수준 zoom 에서의 세계 지도 픽셀 좌표 */
export function project(p: LatLng, zoom: number): Point {
  const size = TILE * 2 ** zoom;
  const sin = Math.min(Math.max(Math.sin((p.lat * Math.PI) / 180), -0.9999), 0.9999);
  return {
    x: ((p.lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

/** project 의 반대 */
export function unproject(pt: Point, zoom: number): LatLng {
  const size = TILE * 2 ** zoom;
  const n = Math.PI - (2 * Math.PI * pt.y) / size;
  return {
    lat: (180 / Math.PI) * Math.atan(Math.sinh(n)),
    lng: (pt.x / size) * 360 - 180,
  };
}

/** 가운데 좌표·확대 수준·화면 크기(px)로 화면에 보이는 영역 */
export function boundsFromView(
  center: LatLng,
  zoom: number,
  size: { width: number; height: number },
): Bounds {
  const c = project(center, zoom);
  const nw = unproject({ x: c.x - size.width / 2, y: c.y - size.height / 2 }, zoom);
  const se = unproject({ x: c.x + size.width / 2, y: c.y + size.height / 2 }, zoom);
  return { north: nw.lat, west: nw.lng, south: se.lat, east: se.lng };
}

export function boundsCenter(b: Bounds): LatLng {
  return { lat: (b.north + b.south) / 2, lng: (b.east + b.west) / 2 };
}

/** 점들을 모두 감싸는 영역. 점이 없으면 null */
export function boundsOf(points: LatLng[]): Bounds | null {
  if (points.length === 0) return null;
  let south = Infinity;
  let west = Infinity;
  let north = -Infinity;
  let east = -Infinity;
  for (const p of points) {
    south = Math.min(south, p.lat);
    north = Math.max(north, p.lat);
    west = Math.min(west, p.lng);
    east = Math.max(east, p.lng);
  }
  return { south, west, north, east };
}

/** 영역을 가로·세로로 ratio 만큼 넓힘 (0.2 = 사방으로 20%씩). 조회할 때 가장자리 핀이 잘리지 않게 */
export function padBounds(b: Bounds, ratio: number): Bounds {
  const dLat = (b.north - b.south) * ratio;
  const dLng = (b.east - b.west) * ratio;
  return { south: b.south - dLat, north: b.north + dLat, west: b.west - dLng, east: b.east + dLng };
}

/** 영역이 화면 안에 다 들어오는 가장 큰 확대 수준 (정수). paddingPx 는 화면 가장자리 여백 */
export function zoomToFit(
  b: Bounds,
  size: { width: number; height: number },
  paddingPx = 40,
): number {
  const w = Math.max(size.width - paddingPx * 2, 1);
  const h = Math.max(size.height - paddingPx * 2, 1);
  for (let z = MAX_ZOOM; z > MIN_ZOOM; z--) {
    const nw = project({ lat: b.north, lng: b.west }, z);
    const se = project({ lat: b.south, lng: b.east }, z);
    if (se.x - nw.x <= w && se.y - nw.y <= h) return z;
  }
  return MIN_ZOOM;
}

// ── "이 지역 재검색" ─────────────────────────────────────────

/**
 * 마지막으로 검색한 영역에서 지도를 충분히 움직였거나 확대·축소했는지.
 * true 이면 "이 지역 재검색" 버튼을 보여 준다 (기능정의서 5장).
 * - 검색한 영역 안에서 확대만 했으면 이미 다 불러온 곳이라 묻지 않음 (묶음을 눌러 확대할 때 등)
 * - 가운데가 화면 폭·높이의 25% 넘게 이동
 * - 보이는 넓이가 2배 넘게 커지거나 절반 밑으로 작아짐
 */
export function shouldOfferResearch(searched: Bounds, current: Bounds): boolean {
  const sLat = searched.north - searched.south;
  const sLng = searched.east - searched.west;
  if (sLat <= 0 || sLng <= 0) return true;
  const inside =
    current.south >= searched.south &&
    current.north <= searched.north &&
    current.west >= searched.west &&
    current.east <= searched.east;
  if (inside) return false;
  const a = boundsCenter(searched);
  const b = boundsCenter(current);
  if (Math.abs(a.lat - b.lat) > sLat * 0.25 || Math.abs(a.lng - b.lng) > sLng * 0.25) return true;
  const areaRatio = ((current.north - current.south) * (current.east - current.west)) / (sLat * sLng);
  return areaRatio > 2 || areaRatio < 0.5;
}

// ── 핀 ───────────────────────────────────────────────────────

export interface PinStyle {
  /** 첫 번째 카테고리 색 */
  color: string;
  /** 영업 종료·휴무·폐업이면 흐리게 */
  dimmed: boolean;
}

export function pinStyle(f: Facility, now: Date = new Date()): PinStyle {
  return { color: CATEGORY_COLOR[f.categories[0]], dimmed: isDimmed(getOpenStatus(f, now).state) };
}

// ── 핀 묶기 (클러스터) ─────────────────────────────────────────

export interface MapPin {
  kind: 'pin';
  facility: Facility;
  position: LatLng;
}

export interface MapCluster {
  kind: 'cluster';
  /** 같은 확대 수준에서 같은 묶음이면 같은 값 (지도 SDK 마커 key 로 씀) */
  id: string;
  position: LatLng;
  count: number;
  facilityIds: string[];
  /** 묶음 안 시설을 모두 감싸는 영역. 누르면 이 영역으로 확대 */
  bounds: Bounds;
}

export type MapMarker = MapPin | MapCluster;

/**
 * 확대 수준이 낮으면 가까운 핀을 묶어 개수로 보여 준다 (기능정의서 5장).
 * 화면을 cellPx 크기 칸으로 나눠 같은 칸에 든 시설을 하나로 묶는 단순한 방식.
 * 수도권 수백 곳 규모에서는 이걸로 충분히 빠르다.
 * 결과는 묶음이 먼저, 그다음 개별 핀(남→북 순서: 위쪽 핀이 아래 핀을 덮지 않게).
 */
export function clusterFacilities(
  facilities: Facility[],
  zoom: number,
  options: { cellPx?: number; maxClusterZoom?: number } = {},
): MapMarker[] {
  const cellPx = options.cellPx ?? 64;
  const maxZoom = options.maxClusterZoom ?? MAX_CLUSTER_ZOOM;
  const pin = (f: Facility): MapPin => ({ kind: 'pin', facility: f, position: { lat: f.lat, lng: f.lng } });
  const byLat = (a: MapPin, b: MapPin) => b.position.lat - a.position.lat;

  if (zoom >= maxZoom) return facilities.map(pin).sort(byLat);

  const z = Math.floor(zoom);
  const cells = new Map<string, Facility[]>();
  for (const f of facilities) {
    const p = project(f, z);
    const key = `${Math.floor(p.x / cellPx)}:${Math.floor(p.y / cellPx)}`;
    const list = cells.get(key);
    if (list) list.push(f);
    else cells.set(key, [f]);
  }

  const clusters: MapCluster[] = [];
  const pins: MapPin[] = [];
  for (const [key, list] of cells) {
    if (list.length === 1) {
      pins.push(pin(list[0]));
      continue;
    }
    const lat = list.reduce((s, f) => s + f.lat, 0) / list.length;
    const lng = list.reduce((s, f) => s + f.lng, 0) / list.length;
    clusters.push({
      kind: 'cluster',
      id: `${z}:${key}`,
      position: { lat, lng },
      count: list.length,
      facilityIds: list.map((f) => f.id),
      bounds: boundsOf(list)!,
    });
  }
  clusters.sort((a, b) => b.count - a.count);
  return [...clusters, ...pins.sort(byLat)];
}

/** 묶음 표시 글자 (100곳 이상은 "99+") */
export function clusterLabel(count: number): string {
  return count > 99 ? '99+' : String(count);
}

/** 영역 안의 시설만 (목록 보기는 지도 영역 안 시설만 보여 준다: 기능정의서 F-02) */
export function facilitiesInBounds<T extends LatLng>(list: T[], b: Bounds): T[] {
  return list.filter((p) => isInBounds(p, b));
}
