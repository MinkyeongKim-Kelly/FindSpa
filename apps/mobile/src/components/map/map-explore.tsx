// 홈의 지도 보기 (기능정의서 F-01, 5장 홈 화면 규칙)
// - 처음엔 현재 위치 중심 (위치 거부 시 서울 시청)
// - 지도를 움직이면 "이 지역 재검색" 버튼 → 누르면 그 영역 시설만 표시
// - 핀을 누르면 아래 미리보기 카드, 묶음을 누르면 그 영역으로 확대
// - 카테고리·필터는 홈에서 걸러진 목록(facilities)으로 이미 반영되어 들어온다

import {
  DEFAULT_ZOOM,
  MAX_ZOOM,
  boundsCenter,
  boundsFromView,
  clusterFacilities,
  facilitiesInBounds,
  padBounds,
  shouldOfferResearch,
  zoomToFit,
  type Bounds,
  type Facility,
  type LatLng,
} from '@fandspa/shared';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FacilityCard } from '@/components/facility-card';
import { T } from '@/components/ui';
import { Radius, Spacing, useColors } from '@/constants/theme';

import { MapCanvas, type MapCamera } from './index';

/** 검색한 영역보다 조금 넓게 시설을 보여 줘서 가장자리 핀이 갑자기 사라지지 않게 */
const SEARCH_PADDING = 0.15;

export function MapExplore({
  facilities,
  origin,
  usingDeviceLocation,
  onPressLocation,
}: {
  facilities: Facility[];
  origin: LatLng;
  usingDeviceLocation: boolean;
  onPressLocation: () => void;
}) {
  const c = useColors();
  const [camera, setCamera] = useState<MapCamera>({ center: origin, zoom: DEFAULT_ZOOM });
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [searched, setSearched] = useState<Bounds | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const view = size ? boundsFromView(camera.center, camera.zoom, size) : null;

  // 처음 크기가 정해지면 그 화면 영역을 검색한 것으로 친다
  const handleSize = (s: { width: number; height: number }) => {
    setSize(s);
    setSearched((prev) => prev ?? boundsFromView(camera.center, camera.zoom, s));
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
  const markers = useMemo(() => clusterFacilities(visible, camera.zoom), [visible, camera.zoom]);
  const selected = selectedId ? visible.find((f) => f.id === selectedId) : undefined;
  const offerResearch = !!(searched && view && shouldOfferResearch(searched, view));

  const research = () => {
    if (view) setSearched(view);
    setSelectedId(null);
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

      {offerResearch && (
        <View style={styles.researchWrap} pointerEvents="box-none">
          <Pressable
            onPress={research}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.floating,
              { backgroundColor: c.background, borderColor: c.border },
              pressed && styles.pressed,
            ]}>
            <T variant="bodyBold" color={c.tint}>
              ↻ 이 지역 재검색
            </T>
          </Pressable>
        </View>
      )}

      {searched && visible.length === 0 && !offerResearch && (
        <View style={styles.researchWrap} pointerEvents="none">
          <View style={[styles.floating, { backgroundColor: c.background, borderColor: c.border }]}>
            <T variant="small" secondary>
              이 지역에는 조건에 맞는 시설이 없어요. 지도를 움직이거나 축소해 보세요.
            </T>
          </View>
        </View>
      )}

      <View style={styles.bottom} pointerEvents="box-none">
        <Pressable
          onPress={onPressLocation}
          accessibilityRole="button"
          accessibilityLabel={usingDeviceLocation ? '내 위치로 이동' : '현재 위치 사용'}
          style={({ pressed }) => [
            styles.locationButton,
            { backgroundColor: c.background, borderColor: c.border },
            pressed && styles.pressed,
          ]}>
          <T variant="heading" color={usingDeviceLocation ? c.tint : c.textSecondary}>
            ◎
          </T>
        </Pressable>
        {selected && (
          <View style={[styles.preview, { backgroundColor: c.background, borderColor: c.border }]}>
            <FacilityCard facility={selected} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  researchWrap: { position: 'absolute', top: Spacing.three, left: 0, right: 0, alignItems: 'center' },
  floating: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: '80%',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  pressed: { opacity: 0.6 },
  bottom: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    bottom: Spacing.three,
    gap: Spacing.two,
    alignItems: 'flex-end',
  },
  locationButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  preview: {
    alignSelf: 'stretch',
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    elevation: 4,
  },
});
