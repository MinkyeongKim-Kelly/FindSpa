// 시설 상세 — 기능정의서 F-07~F-12. 값이 없는 항목은 숨긴다.
// 구성: 화면 끝까지 꽉 찬 사진(좌우 넘김) + 떠 있는 뒤로·공유·찜 버튼 → 아래로 내리면 제목줄이 서서히 나타남
//       → 이름·영업 상태 → 핵심 정보 3칸(영업·거리·가격) → 특징 → 바로가기 → 요금·영업시간·시설·정책·위치·리뷰
//       → 화면 아래 고정된 가격 + 길찾기 바

import {
  AMENITY_LABEL,
  BATH_TYPE_LABEL,
  CATEGORY_LABEL,
  distanceMeters,
  facilityHighlights,
  formatDistance,
  formatPrice,
  getOpenStatus,
  POLICY_LABEL,
  SAUNA_ROOM_LABEL,
  toKst,
  WEEKDAY_LABEL,
  type Amenity,
  type Facility,
  type PolicyValue,
  type PriceItem,
} from '@fandspa/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { areaOf } from '@/components/facility-card';
import { OpenBadge } from '@/components/open-badge';
import { PhotoCarousel } from '@/components/photo-carousel';
import { isExamplePhoto } from '@/components/photo-view';
import { Button, EmptyState, Icon, Skeleton, T, type IconName } from '@/components/ui';
import { Gutter, Radius, Spacing, cardShadow, useColors, useIsDark } from '@/constants/theme';
import { callFacility, openDirections, openPosting, shareFacility } from '@/lib/actions';
import { useAppStore } from '@/store/app-store';

/** 한국식으로 월요일부터 표시 */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const AUDIENCE_ORDER: PriceItem['audience'][] = ['adult', 'child', 'senior', 'extra'];
const NATIVE_DRIVER = Platform.OS !== 'web';

const HIGHLIGHT_ICON: Record<string, IconName> = {
  '24시간': 'moon-outline',
  온천수: 'water-outline',
  노천탕: 'leaf-outline',
  불한증막: 'flame-outline',
  수면실: 'bed-outline',
  개별탕: 'people-outline',
  '무료 주차': 'car-outline',
};

const AMENITY_ICON: Record<Amenity, IconName> = {
  sleeping_room: 'bed-outline',
  restaurant: 'restaurant-outline',
  massage: 'hand-left-outline',
  kids: 'happy-outline',
  fitness: 'barbell-outline',
  locker: 'lock-closed-outline',
  wifi: 'wifi-outline',
  charcoal_kiln: 'bonfire-outline',
};

export default function FacilityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getFacility, addRecentView, loading } = useAppStore();
  const f = getFacility(id);

  useEffect(() => {
    if (f) addRecentView(f.id);
  }, [f, addRecentView]);

  if (!f) {
    if (loading) return <DetailSkeleton />;
    return (
      <View style={styles.flex}>
        <FloatingButtons />
        <EmptyState
          icon="alert-circle-outline"
          title="시설을 찾을 수 없어요"
          message="삭제되었거나 비공개로 바뀐 시설일 수 있어요."
          action={<Button label="홈으로" kind="secondary" onPress={() => router.replace('/')} />}
        />
      </View>
    );
  }
  return <Detail f={f} />;
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** 사진 위에 떠 있는 뒤로·공유·찜 버튼 */
function FloatingButtons({ f, solid }: { f?: Facility; solid?: Animated.AnimatedInterpolation<number> }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { isFavorite, toggleFavorite } = useAppStore();
  const fav = f ? isFavorite(f.id) : false;
  const button = (icon: IconName, label: string, onPress: () => void, color?: string) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [styles.roundButton, cardShadow(false), pressed && styles.pressedScale]}>
      <Icon name={icon} size={20} color={color ?? '#1B1714'} />
    </Pressable>
  );
  return (
    <View style={[styles.floatingBar, { paddingTop: insets.top + Spacing.two }]} pointerEvents="box-none">
      {solid ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: c.surface, opacity: solid, borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth }]}
        />
      ) : null}
      {button('chevron-back', '뒤로', goBack)}
      {f && solid ? (
        <Animated.View style={[styles.floatingTitle, { opacity: solid }]} pointerEvents="none">
          <T variant="subheading" numberOfLines={1}>
            {f.name}
          </T>
        </Animated.View>
      ) : (
        <View style={styles.flex} />
      )}
      {f ? (
        <View style={styles.floatingRight}>
          {button('share-outline', '공유', () => shareFacility(f))}
          {button(fav ? 'heart' : 'heart-outline', fav ? '찜 해제' : '찜하기', () => toggleFavorite(f.id), fav ? c.tint : undefined)}
        </View>
      ) : null}
    </View>
  );
}

function Detail({ f }: { f: Facility }) {
  const c = useColors();
  const dark = useIsDark();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { origin } = useAppStore();
  const [scrollY] = useState(() => new Animated.Value(0));
  const [photoIndex, setPhotoIndex] = useState(0);
  const status = getOpenStatus(f);
  const heroHeight = Math.round(Math.min(width, 640) * 0.82);
  const highlights = facilityHighlights(f, 7);
  const distance = formatDistance(distanceMeters(origin, f));
  const example = f.photos.some((p) => isExamplePhoto(p, f.id));
  const bottomBarHeight = 84 + insets.bottom;

  // 사진이 거의 다 가려질 즈음 제목줄이 서서히 나타난다
  const solid = scrollY.interpolate({
    inputRange: [heroHeight - 140, heroHeight - 60],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  // 사진은 당겨 내리면 살짝 커지고, 올리면 천천히 따라 올라간다 (깊이감)
  const heroTranslate = scrollY.interpolate({
    inputRange: [-200, 0, heroHeight],
    outputRange: [-100, 0, heroHeight * 0.35],
    extrapolateLeft: 'extend',
    extrapolateRight: 'clamp',
  });
  const heroScale = scrollY.interpolate({ inputRange: [-200, 0], outputRange: [1.5, 1], extrapolate: 'clamp' });

  return (
    <View style={[styles.flex, { backgroundColor: c.background }]}>
      <Animated.ScrollView
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: NATIVE_DRIVER })}
        contentContainerStyle={{ paddingBottom: bottomBarHeight + Spacing.four }}>
        <Animated.View style={{ height: heroHeight, transform: [{ translateY: heroTranslate }, { scale: heroScale }] }}>
          <PhotoCarousel
            photos={f.photos}
            seed={f.id}
            dots={false}
            showSampleLabel={false}
            onIndexChange={setPhotoIndex}
            onPressPhoto={(i) => router.push({ pathname: '/gallery/[id]', params: { id: f.id, start: String(i) } })}
            style={{ height: heroHeight }}
          />
          <View style={styles.counter} pointerEvents="none">
            <T variant="caption" color="#FFFFFF" style={styles.semibold}>
              {f.photos.length > 1 ? `${photoIndex + 1} / ${f.photos.length}` : ''}
              {f.photos.length > 1 && example ? ' · ' : ''}
              {example ? '예시 사진' : ''}
            </T>
          </View>
        </Animated.View>

        <View style={[styles.sheet, { backgroundColor: c.background }]}>
          <T variant="small" secondary>
            {f.categories.map((k) => CATEGORY_LABEL[k]).join(' · ')} · {areaOf(f.address)}
          </T>
          <T variant="display" style={styles.name}>
            {f.name}
          </T>
          <OpenBadge status={status} />
          {f.summary ? (
            <T secondary style={styles.summary}>
              {f.summary}
            </T>
          ) : null}

          {/* 핵심 정보 3칸 */}
          <View style={[styles.facts, { borderColor: c.border }]}>
            <Fact
              icon="time-outline"
              label="영업"
              value={f.is24h ? '24시간' : status.state === 'open' ? '영업 중' : status.label}
              color={status.state === 'open' ? c.success : undefined}
            />
            <View style={[styles.factDivider, { backgroundColor: c.border }]} />
            <Fact icon="navigate-outline" label="거리" value={distance} />
            <View style={[styles.factDivider, { backgroundColor: c.border }]} />
            <Fact icon="pricetag-outline" label="성인" value={formatPrice(f.baseAdultPrice)} />
          </View>

          {/* 바로가기 */}
          <View style={styles.quick}>
            <QuickAction icon="navigate-outline" label="길찾기" onPress={() => openDirections(f)} />
            {f.phone ? <QuickAction icon="call-outline" label="전화" onPress={() => callFacility(f)} /> : null}
            <QuickAction icon="share-social-outline" label="공유" onPress={() => shareFacility(f)} />
            <QuickAction
              icon="create-outline"
              label="정보 수정"
              onPress={() => openPosting('정보 수정 제안', { pathname: '/report/[id]', params: { id: f.id } })}
            />
          </View>
        </View>

        {highlights.length > 0 && (
          <Block title="이런 점이 좋아요">
            <View style={styles.iconGrid}>
              {highlights.map((h) => (
                <IconItem key={h} icon={HIGHLIGHT_ICON[h] ?? 'checkmark-circle-outline'} label={h} />
              ))}
            </View>
          </Block>
        )}

        <PriceBlock f={f} />
        <HoursBlock f={f} />
        <BathBlock f={f} />
        <AmenityBlock f={f} />
        <PolicyBlock f={f} />

        <Block title="위치">
          <View style={[styles.mapBox, { backgroundColor: dark ? '#1E1B19' : '#EFECE7' }]}>
            <View style={[styles.mapRoadH, { backgroundColor: dark ? '#2A2623' : '#FFFFFF' }]} />
            <View style={[styles.mapRoadV, { backgroundColor: dark ? '#2A2623' : '#FFFFFF' }]} />
            <View style={[styles.mapPin, { backgroundColor: c.tint }, cardShadow(dark, 'float')]}>
              <Icon name="water" size={18} color="#FFFFFF" />
            </View>
            <T variant="caption" secondary style={styles.mapNote}>
              지도는 네이버 지도 연결 후 표시돼요
            </T>
          </View>
          <T variant="bodyBold">{f.address}</T>
          {f.nearestStation ? (
            <View style={styles.inline}>
              <Icon name="train-outline" size={15} color={c.textSecondary} />
              <T variant="small" secondary>
                {f.nearestStation}
                {f.stationWalkMin ? ` 도보 ${f.stationWalkMin}분` : ''} · 여기서 {distance}
              </T>
            </View>
          ) : null}
        </Block>

        <Block title="리뷰">
          <View style={[styles.reviewSoon, { backgroundColor: c.backgroundElement }]}>
            <View style={styles.stars}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Icon key={i} name="star-outline" size={18} color={c.star} />
              ))}
            </View>
            <T variant="small" secondary>
              리뷰와 별점은 다음 업데이트에서 열려요.
            </T>
          </View>
        </Block>

        <View style={styles.footer}>
          <T variant="caption" secondary style={styles.center}>
            최종 확인일 {f.lastVerifiedAt ?? '-'}
            {f.dataSource === 'sample' ? ' · 개발용 샘플 시설' : ''}
            {example ? '\n사진은 분위기를 보여 주는 예시 사진이에요 (Unsplash)' : ''}
          </T>
        </View>
      </Animated.ScrollView>

      <FloatingButtons f={f} solid={solid} />

      <View
        style={[
          styles.bottomBar,
          { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: insets.bottom + Spacing.three },
        ]}>
        <View style={styles.flex}>
          <T variant="title">
            {formatPrice(f.baseAdultPrice)}
            <T variant="small" secondary>
              {' '}
              성인 1인
            </T>
          </T>
          <OpenBadge status={status} showDetail={false} />
        </View>
        {f.phone ? (
          <Pressable
            onPress={() => callFacility(f)}
            accessibilityRole="button"
            accessibilityLabel="전화하기"
            style={({ pressed }) => [styles.callButton, { borderColor: c.border }, pressed && styles.pressedScale]}>
            <Icon name="call-outline" size={20} />
          </Pressable>
        ) : null}
        <Button label="길찾기" icon="navigate" onPress={() => openDirections(f)} style={styles.bottomButton} />
      </View>
    </View>
  );
}

function Fact({ icon, label, value, color }: { icon: IconName; label: string; value: string; color?: string }) {
  const c = useColors();
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={18} color={c.textSecondary} />
      <T variant="caption" secondary>
        {label}
      </T>
      <T variant="bodyBold" color={color} numberOfLines={1}>
        {value}
      </T>
    </View>
  );
}

function QuickAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.quickItem, pressed && styles.pressedScale]}>
      <View style={[styles.quickIcon, { backgroundColor: c.backgroundElement }]}>
        <Icon name={icon} size={21} />
      </View>
      <T variant="caption" style={styles.semibold}>
        {label}
      </T>
    </Pressable>
  );
}

/** 구분선 + 제목 + 내용 (상자 없이 평평하게) */
function Block({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.block, { borderTopColor: c.border }]}>
      <View style={styles.blockHead}>
        <T variant="heading">{title}</T>
        {right}
      </View>
      {children}
    </View>
  );
}

function IconItem({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.iconItem}>
      <Icon name={icon} size={22} />
      <T style={styles.flexShrink}>{label}</T>
    </View>
  );
}

function CheckedAt({ date }: { date?: string | null }) {
  if (!date) return null;
  return (
    <T variant="caption" secondary>
      {date} 확인
    </T>
  );
}

function PriceBlock({ f }: { f: Facility }) {
  const c = useColors();
  if (f.prices.length === 0) return null;
  const sorted = [...f.prices].sort(
    (a, b) => AUDIENCE_ORDER.indexOf(a.audience) - AUDIENCE_ORDER.indexOf(b.audience),
  );
  return (
    <Block title="요금" right={<CheckedAt date={f.pricesCheckedAt} />}>
      <View style={[styles.table, { borderColor: c.border }]}>
        {sorted.map((p, i) => (
          <View
            key={`${p.label}-${i}`}
            style={[styles.tableRow, { borderBottomColor: c.border }, i === sorted.length - 1 && styles.lastRow]}>
            <T secondary={p.audience === 'extra'}>{p.audience === 'extra' ? `추가 · ${p.label}` : p.label}</T>
            <T variant="bodyBold">{formatPrice(p.amount)}</T>
          </View>
        ))}
      </View>
    </Block>
  );
}

function HoursBlock({ f }: { f: Facility }) {
  const c = useColors();
  const now = toKst(new Date());
  const closures = f.closures.filter((cl) => cl.end >= now.date);
  return (
    <Block title="영업시간" right={<CheckedAt date={f.hoursCheckedAt} />}>
      {f.is24h ? (
        <View style={styles.inline}>
          <Icon name="moon-outline" size={18} />
          <T variant="bodyBold">24시간 영업</T>
        </View>
      ) : (
        <View>
          {WEEK_ORDER.map((d) => {
            const h = f.weeklyHours[d];
            const isToday = d === now.day;
            return (
              <View key={d} style={[styles.hoursRow, isToday && { backgroundColor: c.backgroundElement }]}>
                <T variant={isToday ? 'bodyBold' : 'body'} style={styles.dayCol}>
                  {WEEKDAY_LABEL[d]}
                  {isToday ? '  오늘' : ''}
                </T>
                <T variant={isToday ? 'bodyBold' : 'body'} color={h ? undefined : c.danger}>
                  {h ? `${h.open} ~ ${h.close === '00:00' ? '24:00' : h.close}` : '휴무'}
                </T>
              </View>
            );
          })}
        </View>
      )}
      {f.holidayNote ? <T secondary>{f.holidayNote}</T> : null}
      {f.lastEntryMinutes ? <T secondary>마감 {f.lastEntryMinutes}분 전 입장 마감</T> : null}
      {closures.map((cl) => (
        <T key={cl.start} color={c.danger}>
          임시 휴무 {cl.start} ~ {cl.end}
          {cl.reason ? ` (${cl.reason})` : ''}
        </T>
      ))}
    </Block>
  );
}

function BathBlock({ f }: { f: Facility }) {
  const items: { label: string; icon: IconName }[] = [
    ...f.bathTypes.map((b) => ({
      label: BATH_TYPE_LABEL[b],
      icon: (b === 'outdoor' ? 'leaf-outline' : b === 'foot' ? 'footsteps-outline' : 'water-outline') as IconName,
    })),
    ...f.saunaRooms.map((s) => ({ label: SAUNA_ROOM_LABEL[s], icon: 'flame-outline' as IconName })),
    ...(f.hasPrivateBath ? [{ label: '가족탕·개별탕', icon: 'people-outline' as IconName }] : []),
  ];
  if (items.length === 0 && !f.springWater) return null;
  return (
    <Block title="탕·찜질">
      {f.springWater ? (
        <View style={styles.inline}>
          <Icon name="water" size={18} />
          <T variant="bodyBold">온천수 사용{f.waterType ? ` · ${f.waterType}` : ''}</T>
        </View>
      ) : null}
      <View style={styles.iconGrid}>
        {items.map((it) => (
          <IconItem key={it.label} icon={it.icon} label={it.label} />
        ))}
      </View>
    </Block>
  );
}

function AmenityBlock({ f }: { f: Facility }) {
  const parking =
    f.parkingAvailable === true
      ? `주차 가능${f.parkingFree === true ? ' (무료)' : f.parkingFree === false ? ' (유료)' : ''}`
      : f.parkingAvailable === false
        ? '주차 불가'
        : null;
  if (f.amenities.length === 0 && !parking) return null;
  return (
    <Block title="편의시설">
      <View style={styles.iconGrid}>
        {f.amenities.map((a) => (
          <IconItem key={a} icon={AMENITY_ICON[a] ?? 'checkmark-circle-outline'} label={AMENITY_LABEL[a]} />
        ))}
        {parking ? <IconItem icon="car-outline" label={parking} /> : null}
      </View>
    </Block>
  );
}

function PolicyBlock({ f }: { f: Facility }) {
  const c = useColors();
  const policyColor = (v: PolicyValue) =>
    v === 'allowed' ? c.success : v === 'not_allowed' ? c.danger : c.textSecondary;
  const yesNo = (v: boolean | null | undefined, yes: string, no: string) => (v == null ? null : v ? yes : no);

  const rows: { label: string; value: string; color?: string }[] = [
    { label: '문신 입장', value: POLICY_LABEL[f.tattooPolicy], color: policyColor(f.tattooPolicy) },
    { label: '반려동물', value: POLICY_LABEL[f.petPolicy], color: policyColor(f.petPolicy) },
    { label: '숙박', value: POLICY_LABEL[f.overnightPolicy], color: policyColor(f.overnightPolicy) },
  ];
  const gender = yesNo(f.genderSeparated, '남녀 구분', '남녀 공용');
  if (gender) rows.push({ label: '남녀 구분', value: gender });
  if (f.mixedBath) rows.push({ label: '혼욕', value: '혼욕 구역 있음 (수영복 착용)' });
  if (f.ageLimit) rows.push({ label: '이용 조건', value: f.ageLimit });

  return (
    <Block title="이용 정책">
      <View style={[styles.table, { borderColor: c.border }]}>
        {rows.map((r, i) => (
          <View
            key={r.label}
            style={[styles.tableRow, { borderBottomColor: c.border }, i === rows.length - 1 && styles.lastRow]}>
            <T secondary>{r.label}</T>
            <T variant="bodyBold" color={r.color}>
              {r.value}
            </T>
          </View>
        ))}
      </View>
      <T variant="caption" secondary>
        &apos;확인 필요&apos;는 시설에 아직 확인하지 못한 항목이에요. 방문 전 전화로 확인해 주세요.
      </T>
    </Block>
  );
}

/** 시설 정보를 받는 동안 보여 주는 모양 */
function DetailSkeleton() {
  const { width } = useWindowDimensions();
  const heroHeight = Math.round(Math.min(width, 640) * 0.82);
  return (
    <View style={styles.flex}>
      <Skeleton style={{ height: heroHeight, borderRadius: 0 }} />
      <View style={styles.skeletonBody}>
        <Skeleton style={{ height: 14, width: '40%' }} />
        <Skeleton style={{ height: 30, width: '70%' }} />
        <Skeleton style={{ height: 14, width: '50%' }} />
        <Skeleton style={{ height: 76, borderRadius: Radius.large, marginTop: Spacing.three }} />
      </View>
      <FloatingButtons />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  semibold: { fontWeight: '600' },
  pressedScale: { opacity: 0.8, transform: [{ scale: 0.94 }] },
  floatingBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
  },
  floatingTitle: { flex: 1, paddingHorizontal: Spacing.two },
  floatingRight: { flexDirection: 'row', gap: Spacing.two },
  roundButton: {
    width: 38,
    height: 38,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.96)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  counter: {
    position: 'absolute',
    right: Spacing.four,
    bottom: Radius.xlarge + Spacing.three,
    backgroundColor: 'rgba(17,12,9,0.55)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  sheet: {
    marginTop: -Radius.xlarge,
    borderTopLeftRadius: Radius.xlarge,
    borderTopRightRadius: Radius.xlarge,
    paddingHorizontal: Gutter,
    paddingTop: Spacing.five,
    paddingBottom: Spacing.five,
    gap: Spacing.one + 2,
  },
  name: { marginBottom: 2 },
  summary: { marginTop: Spacing.one },
  facts: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.four,
    paddingVertical: Spacing.four,
    borderWidth: 1,
    borderRadius: Radius.large,
  },
  fact: { flex: 1, alignItems: 'center', gap: 3, paddingHorizontal: 4 },
  factDivider: { width: 1, alignSelf: 'stretch' },
  quick: { flexDirection: 'row', justifyContent: 'space-around', marginTop: Spacing.five },
  quickItem: { alignItems: 'center', gap: 6, minWidth: 64 },
  quickIcon: { width: 50, height: 50, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  block: {
    marginHorizontal: Gutter,
    paddingVertical: Spacing.five,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Spacing.three,
  },
  blockHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.four },
  iconItem: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingRight: Spacing.two },
  inline: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  table: { borderWidth: 1, borderRadius: Radius.large, paddingHorizontal: Spacing.four },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.three + 1,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.three,
  },
  lastRow: { borderBottomWidth: 0 },
  hoursRow: {
    flexDirection: 'row',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    marginHorizontal: -Spacing.three,
    borderRadius: Radius.small,
  },
  dayCol: { width: 90 },
  mapBox: {
    height: 160,
    borderRadius: Radius.large,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mapRoadH: { position: 'absolute', left: 0, right: 0, top: '58%', height: 8 },
  mapRoadV: { position: 'absolute', top: 0, bottom: 0, left: '36%', width: 6 },
  mapPin: { width: 40, height: 40, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  mapNote: { position: 'absolute', bottom: 8 },
  reviewSoon: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.five, borderRadius: Radius.large },
  stars: { flexDirection: 'row', gap: 2 },
  footer: { padding: Spacing.five, alignItems: 'center' },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Gutter,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  callButton: {
    width: 52,
    height: 52,
    borderRadius: Radius.medium,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomButton: { minWidth: 128 },
  skeletonBody: { padding: Gutter, gap: Spacing.three },
});
