// 시설 사진.
// - 샘플 시설은 Unsplash 예시 사진을 쓴다 (packages/shared/src/stock-photos.ts). 실제 그 시설 사진이 아니므로 "예시 사진"이라고 표시한다.
// - 서버에 남아 있는 예전 자리표시 주소(placeholder:태그)도 같은 예시 사진으로 바꿔 보여 준다.
// - thumbnail 을 켜면 작은 사진을 쓰고, 없으면 원본으로 대신한다. 사진을 못 받으면(오프라인 등) 일러스트로 대신한다.
// - 사진은 휴대폰에 저장(캐시)해 두고 다시 받지 않는다.

import {
  isStockPhotoUrl,
  PHOTO_TAGS,
  placeholderToStock,
  thumbnailUrl,
  type Photo,
  type PhotoTag,
} from '@fandspa/shared';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useColors } from '@/constants/theme';

import { PlaceholderArt } from './placeholder-art';
import { T } from './ui';

/** 없다고 확인된 작은 사진 주소. 목록을 다시 그려도 또 받으려 하지 않게 앱이 켜져 있는 동안 기억한다 */
const missingThumbs = new Set<string>();

/** 사진 원래 주소 → 실제로 불러올 주소 (자리표시면 예시 사진) */
export function displayUrl(photo: Photo, seed = ''): string {
  return placeholderToStock(photo.url, seed) ?? photo.url;
}

export function isExamplePhoto(photo: Photo | undefined, seed = ''): boolean {
  return !!photo && isStockPhotoUrl(displayUrl(photo, seed));
}

export function PhotoView({
  photo,
  seed,
  style,
  thumbnail,
  showSampleLabel = true,
}: {
  photo?: Photo;
  /** 예시 사진·일러스트를 고르는 값 (시설 id) */
  seed?: string;
  /** 목록 카드처럼 작게 보여 줄 때 */
  thumbnail?: boolean;
  style?: StyleProp<ViewStyle>;
  /** 예시 사진에 "예시 사진" 표시 */
  showSampleLabel?: boolean;
}) {
  const c = useColors();
  const tagLabel = PHOTO_TAGS.find((t) => t.key === photo?.tag)?.label ?? '사진';
  // 작은 사진을 못 받으면 원본으로, 원본도 못 받으면 일러스트로 다시 그리기 위한 값
  const [failedThumb, setFailedThumb] = useState<string | null>(null);
  const [failedFull, setFailedFull] = useState<string | null>(null);

  const full = photo ? displayUrl(photo, seed) : null;
  if (!photo || !full || failedFull === full) {
    const tag = (photo?.tag ?? 'etc') as PhotoTag;
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={`${tagLabel} 그림 (실제 사진 아님)`} style={style}>
        <PlaceholderArt tag={tag} seed={seed} style={styles.fill} showLabel={showSampleLabel} />
      </View>
    );
  }

  const example = isStockPhotoUrl(full);
  const thumb = thumbnail ? thumbnailUrl(full) : null;
  const uri = thumb && failedThumb !== thumb && !missingThumbs.has(thumb) ? thumb : full;

  return (
    <View style={[{ backgroundColor: c.backgroundElement }, styles.clip, style]}>
      <Image
        source={{ uri }}
        onError={() => {
          if (thumb && uri === thumb) {
            missingThumbs.add(thumb);
            setFailedThumb(thumb);
          } else {
            setFailedFull(full);
          }
        }}
        recyclingKey={full}
        cachePolicy="memory-disk"
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={250}
        accessibilityLabel={example ? `${tagLabel} 예시 사진 (실제 시설 사진 아님)` : `${tagLabel} 사진`}
      />
      {example && showSampleLabel ? (
        <View style={styles.label} pointerEvents="none">
          <T variant="caption" color="#FFFFFF" style={styles.labelText}>
            예시 사진
          </T>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clip: { overflow: 'hidden' },
  label: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  labelText: { fontSize: 10, fontWeight: '600' },
});
