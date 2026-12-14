// 목록의 시설 카드 (기능정의서 5장: 대표사진, 이름, 카테고리, 거리, 요금, 영업 상태 + 찜)

import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  distanceMeters,
  formatDistance,
  formatPrice,
  getOpenStatus,
  type Facility,
} from '@fandspa/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

import { OpenBadge } from './open-badge';
import { PhotoView } from './photo-view';
import { T } from './ui';

export function FacilityCard({ facility: f }: { facility: Facility }) {
  const c = useColors();
  const { origin, isFavorite, toggleFavorite } = useAppStore();
  const status = getOpenStatus(f);
  const fav = isFavorite(f.id);
  const main = f.photos.find((p) => p.isMain) ?? f.photos[0];
  const dimmed = status.state !== 'open' && status.state !== 'entry_closed';

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/facility/[id]', params: { id: f.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${f.name}, ${status.label}, ${formatPrice(f.baseAdultPrice)}`}
      style={({ pressed }) => [styles.card, { borderBottomColor: c.border }, pressed && styles.pressed]}>
      <PhotoView
        photo={main}
        thumbnail
        accent={CATEGORY_COLOR[f.categories[0]]}
        style={[styles.photo, dimmed && styles.dimmed]}
      />
      <View style={styles.body}>
        <T variant="caption" color={CATEGORY_COLOR[f.categories[0]]} style={styles.bold}>
          {f.categories.map((k) => CATEGORY_LABEL[k]).join(' · ')}
        </T>
        <T variant="bodyBold" numberOfLines={1}>
          {f.name}
        </T>
        <T variant="small" secondary numberOfLines={1}>
          {formatDistance(distanceMeters(origin, f))}
          {f.nearestStation ? ` · ${f.nearestStation}${f.stationWalkMin ? ` 도보 ${f.stationWalkMin}분` : ''}` : ''}
        </T>
        <T variant="bodyBold">
          {formatPrice(f.baseAdultPrice)}
          <T variant="caption" secondary>
            {' '}
            성인 기본
          </T>
        </T>
        <OpenBadge status={status} />
      </View>
      <Pressable
        onPress={() => toggleFavorite(f.id)}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={fav ? '찜 해제' : '찜하기'}
        style={styles.heart}>
        <T variant="heading" color={fav ? c.danger : c.textSecondary}>
          {fav ? '♥' : '♡'}
        </T>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.four,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.7 },
  photo: { width: 96, height: 96, borderRadius: Radius.medium, overflow: 'hidden' },
  dimmed: { opacity: 0.5 },
  body: { flex: 1, gap: 2 },
  bold: { fontWeight: '700' },
  heart: { paddingLeft: Spacing.two },
});
