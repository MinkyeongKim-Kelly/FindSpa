// 시설 카드 (기능정의서 5장: 대표사진, 이름, 카테고리, 거리, 요금, 영업 상태 + 찜)
// - large (기본): 좌우로 넘기는 큰 사진 + 영업 상태·찜 버튼, 아래에 이름·지역·거리·특징·가격 (세로 목록)
// - medium: 가로로 흐르는 추천 줄에 쓰는 작은 카드 (width 로 폭 지정)
// - compact: 지도 아래 미리보기용 가로형

import {
  CATEGORY_LABEL,
  distanceMeters,
  facilityHighlights,
  formatDistance,
  formatPrice,
  getOpenStatus,
  type Facility,
  type OpenStatus,
} from '@fandspa/shared';
import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Radius, Spacing, cardShadow, useColors, useIsDark } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

import { PhotoCarousel } from './photo-carousel';
import { PhotoView } from './photo-view';
import { Icon, PressableScale, Skeleton, T } from './ui';

// 웹에서 카드가 <button> 이면 안의 찜 버튼이 "버튼 속 버튼"이 되어 HTML 규칙에 어긋난다.
// 카드는 상세 화면으로 이동하므로 웹에서는 링크 역할로 둔다.
const CARD_ROLE = Platform.OS === 'web' ? 'link' : 'button';

/** "서울 종로구 종로3가 일대" → "종로구" */
export function areaOf(address: string): string {
  const parts = address.split(' ');
  return parts[1] ?? parts[0] ?? '';
}

function useCardInfo(f: Facility) {
  const { origin, isFavorite, toggleFavorite } = useAppStore();
  const status = getOpenStatus(f);
  const distance = formatDistance(distanceMeters(origin, f));
  const station = f.nearestStation
    ? `${f.nearestStation}${f.stationWalkMin ? ` 도보 ${f.stationWalkMin}분` : ''}`
    : null;
  return {
    status,
    distance,
    station,
    category: CATEGORY_LABEL[f.categories[0]],
    fav: isFavorite(f.id),
    toggle: () => toggleFavorite(f.id),
    open: () => router.push({ pathname: '/facility/[id]', params: { id: f.id } }),
    a11y: `${f.name}, ${f.categories.map((k) => CATEGORY_LABEL[k]).join(' · ')}, ${status.label}, 성인 ${formatPrice(f.baseAdultPrice)}, ${distance}`,
  };
}

/** 사진 위 찜 버튼 (하얀 동그라미) */
function Heart({ fav, onPress, size = 34 }: { fav: boolean; onPress: () => void; size?: number }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={fav ? '찜 해제' : '찜하기'}
      accessibilityState={{ selected: fav }}
      style={({ pressed }) => [
        styles.heart,
        { width: size, height: size },
        cardShadow(false),
        pressed && styles.heartPressed,
      ]}>
      <Icon name={fav ? 'heart' : 'heart-outline'} size={Math.round(size * 0.53)} color={fav ? c.tint : '#1B1714'} />
    </Pressable>
  );
}

/** 사진 위 영업 상태 알약 (사진 위라 화면 모드와 관계없이 흰 바탕) */
function StatusPill({ status }: { status: OpenStatus }) {
  const color = status.state === 'open' ? '#16834F' : status.state === 'entry_closed' ? '#A86509' : '#6F6660';
  return (
    <View style={styles.statusPill}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <T variant="caption" color="#1B1714" style={styles.semibold}>
        {status.label}
      </T>
    </View>
  );
}

export function FacilityCard({
  facility: f,
  variant = 'large',
  width,
}: {
  facility: Facility;
  variant?: 'large' | 'medium' | 'compact';
  /** medium 카드 폭 */
  width?: number;
}) {
  const c = useColors();
  const dark = useIsDark();
  const info = useCardInfo(f);
  // 오늘 문 닫은 정도로는 사진을 흐리게 하지 않는다 (상태 알약으로 충분). 휴업·폐업만 흐리게
  const dimmed = info.status.state === 'temporarily_closed' || info.status.state === 'permanently_closed';
  const main = f.photos.find((p) => p.isMain) ?? f.photos[0];
  const price = (
    <>
      {formatPrice(f.baseAdultPrice)}
      <T variant="small" secondary>
        {' '}
        성인
      </T>
    </>
  );

  if (variant === 'compact') {
    return (
      <Pressable
        onPress={info.open}
        accessibilityRole={CARD_ROLE}
        accessibilityLabel={info.a11y}
        style={({ pressed }) => [
          styles.compact,
          { backgroundColor: c.surface, borderColor: dark ? c.border : 'transparent' },
          cardShadow(dark, 'float'),
          pressed && styles.pressed,
        ]}>
        <PhotoView
          photo={main}
          seed={f.id}
          thumbnail
          showSampleLabel={false}
          style={[styles.compactPhoto, dimmed && styles.dimmed]}
        />
        <View style={styles.compactBody}>
          <T variant="caption" secondary numberOfLines={1}>
            {info.category} · {areaOf(f.address)}
          </T>
          <T variant="subheading" numberOfLines={1}>
            {f.name}
          </T>
          <View style={styles.metaRow}>
            <View
              style={[styles.dot, { backgroundColor: info.status.state === 'open' ? c.success : c.textSecondary }]}
            />
            <T variant="small" secondary numberOfLines={1} style={styles.shrink}>
              {info.status.label} · {info.distance}
            </T>
          </View>
          <T variant="bodyBold">{price}</T>
        </View>
        <Pressable
          onPress={info.toggle}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={info.fav ? '찜 해제' : '찜하기'}
          style={styles.compactHeart}>
          <Icon name={info.fav ? 'heart' : 'heart-outline'} size={20} color={info.fav ? c.tint : c.textSecondary} />
        </Pressable>
      </Pressable>
    );
  }

  if (variant === 'medium') {
    return (
      <PressableScale
        onPress={info.open}
        accessibilityRole={CARD_ROLE}
        accessibilityLabel={info.a11y}
        style={[styles.medium, { width }]}>
        <View style={[styles.mediumPhotoWrap, { backgroundColor: c.backgroundElement }]}>
          <PhotoView
            photo={main}
            seed={f.id}
            thumbnail
            showSampleLabel={false}
            style={[styles.fill, dimmed && styles.dimmed]}
          />
          <View style={styles.photoTop} pointerEvents="box-none">
            <StatusPill status={info.status} />
            <Heart fav={info.fav} onPress={info.toggle} size={30} />
          </View>
        </View>
        <T variant="bodyBold" numberOfLines={1}>
          {f.name}
        </T>
        <T variant="small" secondary numberOfLines={1}>
          {info.category} · {info.distance}
        </T>
        <T variant="bodyBold" style={styles.mediumPrice}>
          {price}
        </T>
      </PressableScale>
    );
  }

  const highlights = facilityHighlights(f);
  const second = [info.station, info.status.detail].filter(Boolean).join(' · ');
  return (
    <Pressable onPress={info.open} accessibilityRole={CARD_ROLE} accessibilityLabel={info.a11y} style={styles.large}>
      <PhotoCarousel
        photos={f.photos}
        seed={f.id}
        thumbnail
        style={[styles.largePhoto, { backgroundColor: c.backgroundElement }, dimmed && styles.dimmed]}
        overlay={
          <View style={styles.photoTop} pointerEvents="box-none">
            <StatusPill status={info.status} />
            <Heart fav={info.fav} onPress={info.toggle} />
          </View>
        }
      />
      <View style={styles.largeBody}>
        <View style={styles.titleRow}>
          <T variant="subheading" numberOfLines={1} style={styles.flex}>
            {f.name}
          </T>
          {f.favoriteCount > 0 ? (
            <View style={styles.favCount}>
              <Icon name="heart" size={13} color={c.tint} />
              <T variant="small" style={styles.semibold}>
                {f.favoriteCount}
              </T>
            </View>
          ) : null}
        </View>
        <T variant="small" secondary numberOfLines={1}>
          {info.category} · {areaOf(f.address)} · {info.distance}
        </T>
        {second ? (
          <T variant="small" secondary numberOfLines={1}>
            {second}
          </T>
        ) : null}
        {highlights.length > 0 && (
          <View style={styles.tags}>
            {highlights.map((h) => (
              <View key={h} style={[styles.tag, { backgroundColor: c.backgroundElement }]}>
                <T variant="caption" color={c.textSecondary} style={styles.semibold}>
                  {h}
                </T>
              </View>
            ))}
          </View>
        )}
        <T variant="subheading" style={styles.largePrice}>
          {price}
        </T>
      </View>
    </Pressable>
  );
}

/** 불러오는 동안 카드 자리를 채우는 회색 모양 */
export function FacilityCardSkeleton({ variant = 'large', width }: { variant?: 'large' | 'medium'; width?: number }) {
  if (variant === 'medium') {
    return (
      <View style={[styles.medium, { width }]}>
        <Skeleton style={[styles.mediumPhotoWrap, { marginBottom: 8 }]} />
        <Skeleton style={{ height: 16, width: '80%' }} />
        <Skeleton style={{ height: 12, width: '55%', marginTop: 6 }} />
      </View>
    );
  }
  return (
    <View style={styles.large}>
      <Skeleton style={[styles.largePhoto, { borderRadius: Radius.large }]} />
      <View style={styles.largeBody}>
        <Skeleton style={{ height: 18, width: '60%' }} />
        <Skeleton style={{ height: 13, width: '80%', marginTop: 6 }} />
        <Skeleton style={{ height: 13, width: '40%', marginTop: 6 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  fill: { width: '100%', height: '100%' },
  semibold: { fontWeight: '600' },
  pressed: { opacity: 0.85 },
  dimmed: { opacity: 0.6 },
  dot: { width: 7, height: 7, borderRadius: Radius.pill },
  heart: {
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartPressed: { transform: [{ scale: 0.88 }] },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    height: 26,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  photoTop: {
    position: 'absolute',
    top: Spacing.three,
    left: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  // large
  large: { marginHorizontal: 20, marginBottom: 28 },
  largePhoto: { aspectRatio: 4 / 3, borderRadius: Radius.large },
  largeBody: { paddingTop: Spacing.three, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  favCount: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 5 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  largePrice: { marginTop: 6 },
  // medium
  medium: { gap: 2 },
  mediumPhotoWrap: { aspectRatio: 4 / 3, borderRadius: Radius.large, overflow: 'hidden', marginBottom: 8 },
  mediumPrice: { marginTop: 3 },
  // compact
  compact: {
    flexDirection: 'row',
    gap: Spacing.three,
    padding: Spacing.three,
    alignItems: 'center',
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
  },
  compactPhoto: { width: 92, height: 92, borderRadius: Radius.medium },
  compactBody: { flex: 1, gap: 2 },
  compactHeart: { alignSelf: 'flex-start', padding: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
});
