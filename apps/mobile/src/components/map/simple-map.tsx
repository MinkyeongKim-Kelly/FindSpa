// 배경 지도 없는 임시 지도. 네이버 지도 키를 받기 전에도 지도 탐색 흐름
// (핀 색·흐리게 표시·묶음·미리보기 카드·이 지역 재검색·현재 위치)을 확인할 수 있게 한다.
// 손가락으로 끌어서 이동, +/− 버튼으로 확대·축소. 좌표 계산은 실제 지도와 같은 웹 메르카토르.

import {
  MAX_ZOOM,
  MIN_ZOOM,
  clusterLabel,
  pinStyle,
  project,
  unproject,
  type MapMarker,
} from '@fandspa/shared';
import { useMemo, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { Radius, Spacing, useColors } from '@/constants/theme';

import type { MapCanvasProps } from './map-types';

const GRID_PX = 128;
const PIN = 18;
const PIN_SELECTED = 28;

export function SimpleMap({
  camera,
  markers,
  selectedId,
  onCameraChange,
  onSize,
  onPressPin,
  onPressCluster,
  onPressMap,
  userLocation,
}: MapCanvasProps) {
  const c = useColors();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [drag, setDrag] = useState({ dx: 0, dy: 0 });

  // 끄는 동안에는 camera 가 바뀌지 않으므로 PanResponder 도 그대로 유지된다
  const pan = useMemo(
    () =>
      PanResponder.create({
        // 살짝 누르는 건 핀·빈 곳 누르기로 두고, 실제로 끌 때만 지도를 움직인다
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
        onPanResponderMove: (_, g) => setDrag({ dx: g.dx, dy: g.dy }),
        onPanResponderRelease: (_, g) => {
          const p = project(camera.center, camera.zoom);
          onCameraChange({ center: unproject({ x: p.x - g.dx, y: p.y - g.dy }, camera.zoom), zoom: camera.zoom });
          setDrag({ dx: 0, dy: 0 });
        },
        onPanResponderTerminate: () => setDrag({ dx: 0, dy: 0 }),
      }),
    [camera, onCameraChange],
  );

  const origin = project(camera.center, camera.zoom);
  const toScreen = (lat: number, lng: number) => {
    const p = project({ lat, lng }, camera.zoom);
    return { left: p.x - origin.x + size.width / 2 + drag.dx, top: p.y - origin.y + size.height / 2 + drag.dy };
  };

  // 배경 격자 (지도가 움직이는 느낌을 주기 위한 것)
  const gridOffsetX = ((((size.width / 2 - origin.x + drag.dx) % GRID_PX) + GRID_PX) % GRID_PX);
  const gridOffsetY = ((((size.height / 2 - origin.y + drag.dy) % GRID_PX) + GRID_PX) % GRID_PX);
  const vLines = size.width ? Math.ceil(size.width / GRID_PX) + 1 : 0;
  const hLines = size.height ? Math.ceil(size.height / GRID_PX) + 1 : 0;

  const zoomBy = (d: number) => {
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.zoom + d));
    if (zoom !== camera.zoom) onCameraChange({ center: camera.center, zoom });
  };

  const now = new Date();
  const user = userLocation ? toScreen(userLocation.lat, userLocation.lng) : null;

  return (
    <View
      style={[styles.wrap, { backgroundColor: c.backgroundElement }]}
      onLayout={(e) => {
        const next = { width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height };
        setSize(next);
        onSize(next);
      }}
      {...pan.panHandlers}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onPressMap} accessible={false}>
        {Array.from({ length: vLines }, (_, i) => (
          <View
            key={`v${i}`}
            style={[styles.vLine, { left: gridOffsetX + (i - 1) * GRID_PX, backgroundColor: c.border }]}
          />
        ))}
        {Array.from({ length: hLines }, (_, i) => (
          <View
            key={`h${i}`}
            style={[styles.hLine, { top: gridOffsetY + (i - 1) * GRID_PX, backgroundColor: c.border }]}
          />
        ))}
      </Pressable>

      {size.width > 0 &&
        markers.map((m) => (m.kind === 'cluster' ? renderCluster(m) : renderPin(m)))}

      {user && (
        <View
          pointerEvents="none"
          accessibilityLabel="내 위치"
          style={[styles.user, { left: user.left - 8, top: user.top - 8, borderColor: c.background }]}
        />
      )}

      <View style={styles.zoomBox}>
        <ZoomButton label="+" a11y="확대" onPress={() => zoomBy(1)} />
        <ZoomButton label="−" a11y="축소" onPress={() => zoomBy(-1)} />
      </View>
      <T variant="caption" secondary style={styles.caption} pointerEvents="none">
        임시 지도 · 배경 지도는 네이버 지도 연결 후 표시돼요
      </T>
    </View>
  );

  function renderCluster(m: Extract<MapMarker, { kind: 'cluster' }>) {
    const pos = toScreen(m.position.lat, m.position.lng);
    const d = Math.min(52, 30 + Math.log2(m.count) * 5);
    return (
      <Pressable
        key={m.id}
        onPress={() => onPressCluster(m.id)}
        accessibilityRole="button"
        accessibilityLabel={`시설 ${m.count}곳, 눌러서 확대`}
        style={[
          styles.cluster,
          { left: pos.left - d / 2, top: pos.top - d / 2, width: d, height: d, backgroundColor: c.tint },
        ]}>
        <T variant="small" color={c.tintText} style={styles.bold}>
          {clusterLabel(m.count)}
        </T>
      </Pressable>
    );
  }

  function renderPin(m: Extract<MapMarker, { kind: 'pin' }>) {
    const f = m.facility;
    const style = pinStyle(f, now);
    const selected = f.id === selectedId;
    const d = selected ? PIN_SELECTED : PIN;
    const pos = toScreen(m.position.lat, m.position.lng);
    return (
      <Pressable
        key={f.id}
        onPress={() => onPressPin(f.id)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`${f.name}${style.dimmed ? ', 지금은 영업하지 않음' : ''}`}
        style={[
          styles.pin,
          {
            left: pos.left - d / 2,
            top: pos.top - d / 2,
            width: d,
            height: d,
            backgroundColor: style.color,
            borderColor: c.background,
            opacity: style.dimmed ? 0.4 : 1,
            zIndex: selected ? 2 : 1,
          },
        ]}
      />
    );
  }
}

function ZoomButton({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={({ pressed }) => [
        styles.zoomButton,
        { backgroundColor: c.background, borderColor: c.border },
        pressed && styles.pressed,
      ]}>
      <T variant="heading">{label}</T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, overflow: 'hidden' },
  vLine: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth },
  hLine: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  pin: { position: 'absolute', borderRadius: Radius.pill, borderWidth: 2 },
  cluster: {
    position: 'absolute',
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.9,
    zIndex: 1,
  },
  bold: { fontWeight: '700' },
  user: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: Radius.pill,
    borderWidth: 3,
    backgroundColor: '#1F6FEB',
    zIndex: 3,
  },
  zoomBox: { position: 'absolute', right: Spacing.three, top: Spacing.three, gap: Spacing.two, zIndex: 4 },
  zoomButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.medium,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  caption: { position: 'absolute', left: Spacing.three, bottom: Spacing.two },
});
