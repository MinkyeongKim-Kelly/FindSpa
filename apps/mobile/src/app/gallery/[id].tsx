// 사진 갤러리 — 기능정의서 F-08: 분류 탭(외관·탕·휴게공간·식당), 좌우 스와이프, 확대
// 확대: iOS 는 두 손가락으로 확대 가능. Android 확대는 실제 사진이 들어오는 단계에서 추가.

import { PHOTO_TAGS, type PhotoTag } from '@fandspa/shared';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';

import { PhotoView } from '@/components/photo-view';
import { Chip, T } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

export default function GalleryScreen() {
  const { id, start } = useLocalSearchParams<{ id: string; start?: string }>();
  const { getFacility } = useAppStore();
  const f = getFacility(id);
  const { width, height } = useWindowDimensions();
  const pager = useRef<ScrollViewInstance>(null);
  const [tag, setTag] = useState<PhotoTag | 'all'>('all');
  const [index, setIndex] = useState(Number(start ?? 0));

  const photos = useMemo(
    () => (f ? f.photos.filter((p) => tag === 'all' || p.tag === tag) : []),
    [f, tag],
  );
  const tags = PHOTO_TAGS.filter((t) => f?.photos.some((p) => p.tag === t.key));

  if (!f) return null;

  const selectTag = (t: PhotoTag | 'all') => {
    setTag(t);
    setIndex(0);
    pager.current?.scrollTo({ x: 0, animated: false });
  };

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
        <Chip label={`전체 ${f.photos.length}`} selected={tag === 'all'} onPress={() => selectTag('all')} />
        {tags.map((t) => (
          <Chip
            key={t.key}
            label={`${t.label} ${f.photos.filter((p) => p.tag === t.key).length}`}
            selected={tag === t.key}
            onPress={() => selectTag(t.key)}
          />
        ))}
      </ScrollView>

      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentOffset={{ x: tag === 'all' ? Number(start ?? 0) * width : 0, y: 0 }}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {photos.map((p, i) => (
          <ScrollView
            key={`${p.url}-${i}`}
            style={{ width }}
            contentContainerStyle={styles.zoomContent}
            maximumZoomScale={3}
            minimumZoomScale={1}
            centerContent>
            <PhotoView photo={p} seed={f.id} style={{ width, height: Math.min(width * 0.75, height * 0.6) }} />
          </ScrollView>
        ))}
      </ScrollView>

      <T variant="small" color="#FFFFFF" style={styles.counter}>
        {photos.length ? `${index + 1} / ${photos.length}` : '사진이 없어요'}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000000' },
  tabs: { gap: Spacing.two, padding: Spacing.three },
  zoomContent: { flexGrow: 1, justifyContent: 'center' },
  counter: { textAlign: 'center', paddingVertical: Spacing.four },
});
