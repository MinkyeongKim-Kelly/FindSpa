// 시설 사진. 샘플 데이터의 자리표시 사진은 색 상자로 그린다.

import { PHOTO_TAGS, PLACEHOLDER_PREFIX, type Photo } from '@fandspa/shared';
import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { T } from './ui';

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
}: {
  photo?: Photo;
  /** 자리표시 상자 색 (카테고리 색 등) */
  accent?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const tagLabel = PHOTO_TAGS.find((t) => t.key === photo?.tag)?.label ?? '사진';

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

  return (
    <Image
      source={{ uri: photo.url }}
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
