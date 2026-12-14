// 홈의 지도 보기 (기능정의서 F-01, 5장 홈 화면 규칙)
// - 처음엔 현재 위치 중심 (위치 거부 시 서울 시청)
// - 지도를 움직이면 "이 지역 재검색" 버튼 → 누르면 그 영역 시설만 표시
// - 핀을 누르면 아래 미리보기 카드, 묶음을 누르면 그 영역으로 확대
// - 카테고리·필터는 홈에서 걸러진 목록(facilities)으로 이미 반영되어 들어온다

import {
  DEFAULT_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  boundsCenter,
  boundsFromView,
  boundsOf,
  distanceMeters,
  clusterFacilities,
  facilitiesInBounds,
  padBounds,
  shouldOfferResearch,
  zoomToFit,
  type Bounds,
  type Facility,
  type LatLng,
} from '@fandspa/shared';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FacilityCard } from '@/components/facility-card';
import { Icon, T } from '@/components/ui';
import { Radius, Spacing, cardShadow, useColors, useIsDark } from '@/constants/theme';

import { MapCanvas, type MapCamera } from './index';

/** 검색한 영역보다 조금 넓게 시설을 보여 줘서 가장자리 핀이 갑자기 사라지지 않게 */
const SEARCH_PADDING = 0.15;

export function MapExplore({
  facilities,
  origin,
  usingDeviceLocation,
  onPressLocation,
  header,
  locationDenied,
}: {
  facilities: Facility[];
  origin: LatLng;
  usingDeviceLocation: boolean;
  onPressLocation: () => void;
  /** 지도 위에 띄울 검색창·카테고리 */
  header?: ReactNode;
  locationDenied?: boolean;
}) {
  const c = useColors();
  const dark = useIsDark();
  const [headerH, setHeaderH] = useState(0);
  const [camera, setCamera] = useState<MapCamera>({ center: origin, zoom: DEFAULT_ZOOM });
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [searched, setSearched] = useState<Bounds | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const view = size ? boundsFromView(camera.center, camera.zoom, size) : null;

  // 처음 크기가 정해지면 그 화면 영역을 검색한 것으로 친다
  // 처음 지도를 열면 가까운 시설 12곳이 한 화면에 들어오게 맞춘다 (위·아래 떠 있는 버튼 자리는 빼고)
  const firstCamera = (s: { width: number; height: number }): MapCamera => {
    const near = [...facilities].sort((a, b) => distanceMeters(origin, a) - distanceMeters(origin, b)).slice(0, 12);
    const b = boundsOf([origin, ...near]);
    if (!b) return camera;
    const usable = { width: s.width, height: Math.max(200, s.height - 260) };
    return { center: boundsCenter(b), zoom: Math.min(DEFAULT_ZOOM, zoomToFit(b, usable, 48)) };
  };

  const handleSize = (s: { width: number; height: number }) => {
    setSize(s);
    if (searched) return;
    const cam = firstCamera(s);
    setCamera(cam);
    setSearched(boundsFromView(cam.center, cam.zoom, s));
  };

  // 현재 위치를 새로 받으면 그 위치로 옮기고 다시 검색 (렌더 중에 이전 값과 비교하는 React 권장 방식)
  const [prevOrigin, setPrevOrigin] = useState(origin);
  if (origin !== prevOrigin) {
    setPrevOrigin(origin);
    setCamera({ center: origin, zoom: camera.zoom });
    setSearched(size ? boundsFromView(origin, camera.zoom, size) : null);
    setSelectedId(null);
  }

  const visible = useMemo(
    () => (searched ? facilitiesInBounds(facilities, padBounds(searched, SEARCH_PADDING)) : []),
    [facilities, searched],
  );
  // 가격 알약 핀은 점보다 넓으므로 묶는 칸을 넉넉히 잡는다
  const markers = useMemo(() => clusterFacilities(visible, camera.zoom, { cellPx: 88 }), [visible, camera.zoom]);
  const selected = selectedId ? visible.find((f) => f.id === selectedId) : undefined;
  const offerResearch = !!(searched && view && shouldOfferResearch(searched, view));

  const research = () => {
    if (view) setSearched(view);
    setSelectedId(null);
  };

  const zoomBy = (d: number) => {
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.zoom + d));
    if (zoom !== camera.zoom) setCamera({ center: camera.center, zoom });
  };

  const zoomIntoCluster = (id: string) => {
    const cluster = markers.find((m) => m.kind === 'cluster' && m.id === id);
    if (!cluster || cluster.kind !== 'cluster' || !size) return;
    const zoom = Math.min(MAX_ZOOM, Math.max(camera.zoom + 1, zoomToFit(cluster.bounds, size, 60)));
    setCamera({ center: boundsCenter(cluster.bounds), zoom });
  };

  return (
    <View style={styles.flex}>
      <MapCanvas
        camera={camera}
        markers={markers}
        selectedId={selected?.id ?? null}
        onCameraChange={setCamera}
        onSize={handleSize}
        onPressPin={setSelectedId}
        onPressCluster={zoomIntoCluster}
        onPressMap={() => setSelectedId(null)}
        userLocation={usingDeviceLocation ? origin : null}
      />

      {header ? (
        <View style={styles.header} pointerEvents="box-none" onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}>
          {header}
        </View>
      ) : null}

      <View style={[styles.researchWrap, { top: headerH + Spacing.two }]} pointerEvents="box-none">
        {offerResearch ? (
          <Pressable
            onPress={research}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.floating,
              { backgroundColor: c.surface },
              cardShadow(dark, 'float'),
              pressed && styles.pressed,
            ]}>
            <Icon name="refresh" size={15} color={c.tint} />
            <T variant="small" color={c.tint} style={styles.bold}>
              이 지역 재검색
            </T>
          </Pressable>
        ) : searched && visible.length === 0 ? (
          <View style={[styles.floating, { backgroundColor: c.surface }, cardShadow(dark, 'float')]}>
            <T variant="small" secondary>
              이 지역에는 조건에 맞는 시설이 없어요. 지도를 움직이거나 축소해 보세요.
            </T>
          </View>
        ) : locationDenied ? (
          <View style={[styles.floating, { backgroundColor: c.surface }, cardShadow(dark)]}>
            <T variant="caption" secondary>
              위치 권한이 꺼져 있어 서울 시청 기준이에요
            </T>
          </View>
        ) : null}
      </View>

      <View style={[styles.controls, { bottom: selected ? 196 : 84 }]} pointerEvents="box-none">
        <View style={[styles.zoomBox, { backgroundColor: c.surface }, cardShadow(dark, 'float')]}>
          <Pressable onPress={() => zoomBy(1)} accessibilityRole="button" accessibilityLabel="확대" style={styles.zoomButton}>
            <Icon name="add" size={22} />
          </Pressable>
          <View style={[styles.zoomDivider, { backgroundColor: c.border }]} />
          <Pressable onPress={() => zoomBy(-1)} accessibilityRole="button" accessibilityLabel="축소" style={styles.zoomButton}>
            <Icon name="remove" size={22} />
          </Pressable>
        </View>
        <Pressable
          onPress={onPressLocation}
          accessibilityRole="button"
          accessibilityLabel={usingDeviceLocation ? '내 위치로 이동' : '현재 위치 사용'}
          style={({ pressed }) => [
            styles.locationButton,
            { backgroundColor: c.surface },
            cardShadow(dark, 'float'),
            pressed && styles.pressed,
          ]}>
          <Icon name={usingDeviceLocation ? 'locate' : 'locate-outline'} size={22} color={usingDeviceLocation ? c.tint : c.text} />
        </Pressable>
      </View>

      {selected && (
        <View style={styles.preview} pointerEvents="box-none">
          <FacilityCard facility={selected} variant="compact" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  researchWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  floating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.four,
    height: 38,
    borderRadius: Radius.pill,
    maxWidth: '90%',
  },
  pressed: { opacity: 0.7 },
  controls: { position: 'absolute', right: Spacing.four, gap: Spacing.three, alignItems: 'center' },
  zoomBox: { borderRadius: Radius.medium, overflow: 'hidden' },
  zoomButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  zoomDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 8 },
  locationButton: { width: 44, height: 44, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  // 아래 가운데 "목록" 버튼(홈) 위에 뜨도록
  preview: { position: 'absolute', left: Spacing.four, right: Spacing.four, bottom: 80 },
});
