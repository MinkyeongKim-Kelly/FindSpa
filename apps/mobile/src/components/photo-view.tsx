// 시설 사진. 샘플 데이터의 자리표시 사진은 색 상자로 그린다.
// thumbnail 을 켜면 관리자 웹이 함께 올린 작은 사진을 쓰고, 없으면 원본으로 대신한다 (shared/admin.ts).
// 사진은 휴대폰에 저장(캐시)해 두고 다시 받지 않는다. 목록은 화면에 보이는 카드만 그리므로 저절로 지연 로딩된다.

import { PHOTO_TAGS, PLACEHOLDER_PREFIX, thumbnailUrl, type Photo } from '@fandspa/shared';
import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { T } from './ui';

/** 없다고 확인된 작은 사진 주소. 목록을 다시 그려도 또 받으려 하지 않게 앱이 켜져 있는 동안 기억한다 */
const missingThumbs = new Set<string>();

const PLACEHOLDER_COLOR: Record<string, string> = {
  exterior: '#7FA7C9',
  bath: '#6BB5B0',
  lounge: '#C9A67F',
  restaurant: '#C98F7F',
  etc: '#9AA3AD',
};

export function PhotoView({
  photo,
  accent,
  style,
  thumbnail,
}: {
  photo?: Photo;
  /** 목록 카드처럼 작게 보여 줄 때 */
  thumbnail?: boolean;
  /** 자리표시 상자 색 (카테고리 색 등) */
  accent?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const tagLabel = PHOTO_TAGS.find((t) => t.key === photo?.tag)?.label ?? '사진';
  // 작은 사진을 못 받으면 원본으로 다시 그리기 위한 값
  const [failedThumb, setFailedThumb] = useState<string | null>(null);

  if (!photo || photo.url.startsWith(PLACEHOLDER_PREFIX)) {
    const bg = accent ?? PLACEHOLDER_COLOR[photo?.tag ?? 'etc'];
    return (
      <View
        style={[styles.placeholder, { backgroundColor: bg }, style]}
        accessibilityLabel={`${tagLabel} 사진 자리`}>
        <T variant="small" color="#FFFFFF" style={styles.label}>
          {tagLabel}
        </T>
        <T variant="caption" color="#FFFFFFCC">
          샘플 사진
        </T>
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
      style={[styles.image, style as object]}
      contentFit="cover"
      transition={150}
      accessibilityLabel={`${tagLabel} 사진`}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontWeight: '700' },
  image: { backgroundColor: '#DDD' },
});
