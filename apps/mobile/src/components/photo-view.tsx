// 시설 사진. 샘플 데이터의 자리표시 사진(placeholder:태그)은 일러스트로 그린다 (placeholder-art.tsx).
// thumbnail 을 켜면 관리자 웹이 함께 올린 작은 사진을 쓰고, 없으면 원본으로 대신한다 (shared/admin.ts).
// 사진은 휴대폰에 저장(캐시)해 두고 다시 받지 않는다. 목록은 화면에 보이는 카드만 그리므로 저절로 지연 로딩된다.

import { PHOTO_TAGS, PLACEHOLDER_PREFIX, thumbnailUrl, type Photo, type PhotoTag } from '@fandspa/shared';
import { Image } from 'expo-image';
import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useColors } from '@/constants/theme';

import { PlaceholderArt } from './placeholder-art';

/** 없다고 확인된 작은 사진 주소. 목록을 다시 그려도 또 받으려 하지 않게 앱이 켜져 있는 동안 기억한다 */
const missingThumbs = new Set<string>();

export function PhotoView({
  photo,
  seed,
  style,
  thumbnail,
  showSampleLabel = true,
}: {
  photo?: Photo;
  /** 자리표시 그림의 색 조합을 고르는 값 (시설 id) */
  seed?: string;
  /** 목록 카드처럼 작게 보여 줄 때 */
  thumbnail?: boolean;
  style?: StyleProp<ViewStyle>;
  /** 자리표시 그림에 "샘플 그림" 표시 */
  showSampleLabel?: boolean;
}) {
  const c = useColors();
  const tagLabel = PHOTO_TAGS.find((t) => t.key === photo?.tag)?.label ?? '사진';
  // 작은 사진을 못 받으면 원본으로 다시 그리기 위한 값
  const [failedThumb, setFailedThumb] = useState<string | null>(null);

  if (!photo || photo.url.startsWith(PLACEHOLDER_PREFIX)) {
    const tag = (photo?.tag ?? 'etc') as PhotoTag;
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={`${tagLabel} 그림 (실제 사진 아님)`} style={style}>
        <PlaceholderArt tag={tag} seed={seed} style={{ flex: 1 }} showLabel={showSampleLabel} />
      </View>
    );
  }

  const thumb = thumbnail ? thumbnailUrl(photo.url) : null;
  const uri = thumb && failedThumb !== thumb && !missingThumbs.has(thumb) ? thumb : photo.url;

  return (
    <Image
      source={{ uri }}
      onError={() => {
        if (thumb && uri === thumb) {
          missingThumbs.add(thumb);
          setFailedThumb(thumb);
        }
      }}
      recyclingKey={photo.url}
      cachePolicy="memory-disk"
      style={[{ backgroundColor: c.backgroundElement }, style as object]}
      contentFit="cover"
      transition={150}
      accessibilityLabel={`${tagLabel} 사진`}
    />
  );
}
