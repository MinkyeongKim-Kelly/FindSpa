// 시설 카드 (기능정의서 5장: 대표사진, 이름, 카테고리, 거리, 요금, 영업 상태 + 찜)
// - large (기본): 큰 대표 사진 위에 카테고리·영업 상태 배지와 찜 버튼, 아래에 이름·가격·거리·특징
// - compact: 지도 미리보기 등 좁은 곳용 가로형

import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  distanceMeters,
  facilityHighlights,
  formatDistance,
  formatPrice,
  getOpenStatus,
  isDimmed,
  type Facility,
} from '@fandspa/shared';
import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, cardShadow, useColors, useIsDark } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

import { OpenBadge } from './open-badge';
import { PhotoView } from './photo-view';
import { Badge, Icon, IconButton, T } from './ui';

// 웹에서 카드가 <button> 이면 안의 찜 버튼이 "버튼 속 버튼"이 되어 HTML 규칙에 어긋난다.
// 카드는 상세 화면으로 이동하므로 웹에서는 링크 역할로 둔다.
const CARD_ROLE = Platform.OS === 'web' ? 'link' : 'button';

export function FacilityCard({ facility: f, compact }: { facility: Facility; compact?: boolean }) {
  const c = useColors();
  const dark = useIsDark();
  const { origin, isFavorite, toggleFavorite } = useAppStore();
  const status = getOpenStatus(f);
  const fav = isFavorite(f.id);
  const main = f.photos.find((p) => p.isMain) ?? f.photos[0];
  const dimmed = isDimmed(status.state);
  const category = f.categories.map((k) => CATEGORY_LABEL[k]).join(' · ');
  const distance = formatDistance(distanceMeters(origin, f));
  const station = f.nearestStation
    ? `${f.nearestStation}${f.stationWalkMin ? ` 도보 ${f.stationWalkMin}분` : ''}`
    : null;
  const open = () => router.push({ pathname: '/facility/[id]', params: { id: f.id } });
  const a11y = `${f.name}, ${category}, ${status.label}, 성인 ${formatPrice(f.baseAdultPrice)}, ${distance}`;

  const heart = (
    <IconButton
      icon={fav ? 'heart' : 'heart-outline'}
      label={fav ? '찜 해제' : '찜하기'}
      color={fav ? c.danger : c.text}
      kind="surface"
      size={36}
      onPress={() => toggleFavorite(f.id)}
    />
  );

  if (compact) {
    return (
      <Pressable
        onPress={open}
        accessibilityRole={CARD_ROLE}
        accessibilityLabel={a11y}
        style={({ pressed }) => [styles.compact, pressed && styles.pressed]}>
        <PhotoView
          photo={main}
          seed={f.id}
          thumbnail
          showSampleLabel={false}
          style={[styles.compactPhoto, dimmed && styles.dimmed]}
        />
        <View style={styles.compactBody}>
          <T variant="caption" color={CATEGORY_COLOR[f.categories[0]]} style={styles.bold} numberOfLines={1}>
            {category}
          </T>
          <T variant="bodyBold" numberOfLines={1}>
            {f.name}
          </T>
          <OpenBadge status={status} />
          <T variant="small" secondary numberOfLines={1}>
            {distance}
            {station ? ` · ${station}` : ''}
          </T>
          <T variant="bodyBold" color={c.tint}>
            {formatPrice(f.baseAdultPrice)}
          </T>
        </View>
        {heart}
      </Pressable>
    );
  }

  const highlights = facilityHighlights(f);
  return (
    <Pressable
      onPress={open}
      accessibilityRole={CARD_ROLE}
      accessibilityLabel={a11y}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: c.surface, borderColor: dark ? c.border : 'transparent' },
        cardShadow(dark),
        pressed && styles.cardPressed,
      ]}>
      <View style={styles.photoWrap}>
        <PhotoView photo={main} seed={f.id} thumbnail style={[styles.photo, dimmed && styles.dimmed]} />
        <View style={styles.photoTop} pointerEvents="box-none">
          <Badge label={CATEGORY_LABEL[f.categories[0]]} tone="scrim" />
          {heart}
        </View>
        <View style={styles.photoBottom} pointerEvents="none">
          <View style={[styles.statusPill, { backgroundColor: c.surface }]}>
            <OpenBadge status={status} />
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <T variant="heading" numberOfLines={1} style={styles.flex}>
            {f.name}
          </T>
          {f.favoriteCount > 0 ? <Badge icon="heart" label={`${f.favoriteCount}`} tone="star" /> : null}
        </View>
        <View style={styles.metaRow}>
          <Icon name="location-outline" size={14} color={c.textSecondary} />
          <T variant="small" secondary numberOfLines={1} style={styles.flex}>
            {distance}
            {station ? ` · ${station}` : ''}
          </T>
        </View>
        <View style={styles.bottomRow}>
          <View style={styles.tags}>
            {highlights.map((h) => (
              <Badge key={h} label={h} tone="neutral" />
            ))}
          </View>
          <View style={styles.price}>
            <T variant="caption" secondary>
              성인
            </T>
            <T variant="heading" color={c.tint}>
              {formatPrice(f.baseAdultPrice)}
            </T>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  pressed: { opacity: 0.7 },
  dimmed: { opacity: 0.55 },
  card: {
    marginHorizontal: Spacing.four,
    marginBottom: Spacing.four,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cardPressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  photoWrap: { aspectRatio: 16 / 9, width: '100%' },
  photo: { width: '100%', height: '100%' },
  photoTop: {
    position: 'absolute',
    top: Spacing.three,
    left: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  photoBottom: { position: 'absolute', left: Spacing.three, bottom: Spacing.three },
  statusPill: {
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
    maxWidth: 260,
  },
  body: { padding: Spacing.four, gap: Spacing.one + 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  bottomRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two, marginTop: Spacing.one },
  tags: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.one + 2 },
  price: { alignItems: 'flex-end' },
  compact: { flexDirection: 'row', gap: Spacing.three, padding: Spacing.three, alignItems: 'center' },
  compactPhoto: { width: 92, height: 92, borderRadius: Radius.medium, overflow: 'hidden' },
  compactBody: { flex: 1, gap: 2 },
});
