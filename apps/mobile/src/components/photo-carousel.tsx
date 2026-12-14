// 좌우로 넘기는 사진 묶음 (목록 카드·상세 화면 맨 위).
// 화면 폭을 재서 한 장씩 딱 맞게 넘어가고, 아래에 몇 번째 사진인지 점으로 보여 준다.
// 웹에서는 마우스로 끌어 넘길 수 없으므로 좌우 화살표 버튼을 함께 둔다.

import type { Photo } from '@fandspa/shared';
import { useRef, useState, type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Radius } from '@/constants/theme';

import { PhotoView } from './photo-view';
import { Icon } from './ui';

const MAX_DOTS = 5;

export function PhotoCarousel({
  photos,
  seed,
  thumbnail,
  style,
  onIndexChange,
  onPressPhoto,
  overlay,
  showSampleLabel = true,
  dots = true,
}: {
  photos: Photo[];
  seed: string;
  thumbnail?: boolean;
  /** 크기(높이 또는 aspectRatio)·모서리 */
  style?: StyleProp<ViewStyle>;
  onIndexChange?: (i: number) => void;
  onPressPhoto?: (i: number) => void;
  /** 사진 위에 얹을 것 (배지·찜 버튼 등) */
  overlay?: ReactNode;
  showSampleLabel?: boolean;
  dots?: boolean;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const width = size.width;
  const [index, setIndex] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const list = photos.length ? photos : [undefined];

  const onLayout = (e: LayoutChangeEvent) =>
    setSize({ width: Math.round(e.nativeEvent.layout.width), height: Math.round(e.nativeEvent.layout.height) });
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index && i >= 0 && i < list.length) {
      setIndex(i);
      onIndexChange?.(i);
    }
  };
  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(list.length - 1, i));
    scroller.current?.scrollTo({ x: next * width, animated: true });
    setIndex(next);
    onIndexChange?.(next);
  };

  return (
    <View style={[styles.wrap, style]} onLayout={onLayout}>
      {width > 0 && (
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={32}
          style={StyleSheet.absoluteFill}>
          {list.map((p, i) => {
            const photo = (
              <PhotoView
                photo={p}
                seed={seed}
                thumbnail={thumbnail}
                showSampleLabel={showSampleLabel}
                style={{ width, height: size.height }}
              />
            );
            return onPressPhoto ? (
              <Pressable
                key={p?.url ?? i}
                onPress={() => onPressPhoto(i)}
                accessibilityRole="imagebutton"
                accessibilityLabel={`사진 ${i + 1} / ${list.length} 크게 보기`}>
                {photo}
              </Pressable>
            ) : (
              <View key={p?.url ?? i}>{photo}</View>
            );
          })}
        </ScrollView>
      )}

      {dots && list.length > 1 && (
        <View style={styles.dots} pointerEvents="none">
          {list.slice(0, MAX_DOTS).map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i === Math.min(index, MAX_DOTS - 1) ? styles.dotOn : styles.dotOff]}
            />
          ))}
        </View>
      )}

      {Platform.OS === 'web' && list.length > 1 && (
        <>
          {index > 0 && (
            <Pressable
              onPress={() => goTo(index - 1)}
              accessibilityRole="button"
              accessibilityLabel="이전 사진"
              style={[styles.arrow, styles.arrowLeft]}>
              <Icon name="chevron-back" size={16} color="#1B1714" />
            </Pressable>
          )}
          {index < list.length - 1 && (
            <Pressable
              onPress={() => goTo(index + 1)}
              accessibilityRole="button"
              accessibilityLabel="다음 사진"
              style={[styles.arrow, styles.arrowRight]}>
              <Icon name="chevron-forward" size={16} color="#1B1714" />
            </Pressable>
          )}
        </>
      )}

      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', width: '100%' },
  dots: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 5,
  },
  dot: { width: 6, height: 6, borderRadius: Radius.pill },
  dotOn: { backgroundColor: '#FFFFFF' },
  dotOff: { backgroundColor: 'rgba(255,255,255,0.55)' },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -15,
    width: 30,
    height: 30,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: 10 },
  arrowRight: { right: 10 },
});
