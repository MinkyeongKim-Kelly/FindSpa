// 시설 상세 — 기능정의서 F-07~F-12. 값이 없는 항목은 숨긴다.

import {
  AMENITY_LABEL,
  BATH_TYPE_LABEL,
  CATEGORY_LABEL,
  distanceMeters,
  facilityHighlights,
  formatDistance,
  formatPrice,
  getOpenStatus,
  PLACEHOLDER_PREFIX,
  POLICY_LABEL,
  SAUNA_ROOM_LABEL,
  toKst,
  WEEKDAY_LABEL,
  type Facility,
  type PolicyValue,
  type PriceItem,
} from '@fandspa/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OpenBadge } from '@/components/open-badge';
import { PhotoView } from '@/components/photo-view';
import { Badge, Button, Chip, Icon, Row, Section, T, type IconName } from '@/components/ui';
import { Radius, Spacing, cardShadow, useColors, useIsDark } from '@/constants/theme';
import { callFacility, openDirections, openPosting, shareFacility } from '@/lib/actions';
import { useAppStore } from '@/store/app-store';

/** 한국식으로 월요일부터 표시 */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const AUDIENCE_ORDER: PriceItem['audience'][] = ['adult', 'child', 'senior', 'extra'];

export default function FacilityDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getFacility, addRecentView } = useAppStore();
  const f = getFacility(id);

  useEffect(() => {
    if (f) addRecentView(f.id);
  }, [f, addRecentView]);

  if (!f) {
    return (
      <View style={styles.missing}>
        <T variant="heading">시설을 찾을 수 없어요</T>
        <T secondary>삭제되었거나 비공개로 바뀐 시설일 수 있어요.</T>
      </View>
    );
  }
  return <Detail f={f} />;
}

function Detail({ f }: { f: Facility }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { origin, isFavorite, toggleFavorite } = useAppStore();
  const status = getOpenStatus(f);
  const fav = isFavorite(f.id);
  const highlights = facilityHighlights(f, 4);
  const bottomBarHeight = 76 + insets.bottom;

  return (
    <>
      <Stack.Screen options={{ title: f.name }} />
      <ScrollView
        style={{ backgroundColor: c.background }}
        contentContainerStyle={{ paddingBottom: bottomBarHeight + Spacing.four }}
        contentInsetAdjustmentBehavior="automatic">
        <PhotoSlider f={f} />

        <View style={[styles.sheet, { backgroundColor: c.background }]}>
          <Row>
            {f.categories.map((k) => (
              <Badge key={k} label={CATEGORY_LABEL[k]} tone="tint" />
            ))}
            {highlights.map((h) => (
              <Badge key={h} label={h} />
            ))}
          </Row>
          <T variant="display">{f.name}</T>
          <OpenBadge status={status} />
          {f.summary ? <T secondary>{f.summary}</T> : null}
          <View style={styles.infoRows}>
            <InfoRow icon="location-outline" text={`${formatDistance(distanceMeters(origin, f))} · ${f.address}`} />
            {f.nearestStation ? (
              <InfoRow
                icon="train-outline"
                text={`${f.nearestStation}${f.stationWalkMin ? ` 도보 ${f.stationWalkMin}분` : ''}`}
              />
            ) : null}
          </View>

          <View style={styles.actions}>
            <Action icon="navigate-outline" label="길찾기" onPress={() => openDirections(f)} />
            {f.phone ? <Action icon="call-outline" label="전화" onPress={() => callFacility(f)} /> : null}
            <Action icon="share-social-outline" label="공유" onPress={() => shareFacility(f)} />
            <Action
              icon={fav ? 'heart' : 'heart-outline'}
              label={fav ? '찜 해제' : '찜'}
              color={fav ? c.danger : undefined}
              onPress={() => toggleFavorite(f.id)}
            />
          </View>
        </View>

        <PriceSection f={f} />
        <HoursSection f={f} />
        <BathSection f={f} />
        <AmenitySection f={f} />
        <PolicySection f={f} />

        <Section title="위치" icon="map-outline">
          <T>{f.address}</T>
          <View style={[styles.mapBox, { backgroundColor: c.backgroundElement }]}>
            <Icon name="map-outline" size={28} color={c.textSecondary} />
            <T variant="small" secondary>
              지도는 네이버 지도 연결 후 표시돼요
            </T>
          </View>
        </Section>

        <Section title="리뷰" icon="star-outline">
          <View style={styles.reviewSoon}>
            <View style={styles.stars}>
              {[0, 1, 2, 3, 4].map((i) => (
                <Icon key={i} name="star-outline" size={18} color={c.star} />
              ))}
            </View>
            <T secondary>리뷰와 별점은 다음 업데이트에서 열려요.</T>
          </View>
        </Section>

        <View style={styles.footer}>
          <Pressable
            onPress={() => openPosting('정보 수정 제안', { pathname: '/report/[id]', params: { id: f.id } })}
            accessibilityRole="link"
            hitSlop={8}
            style={styles.reportLink}>
            <Icon name="create-outline" size={16} color={c.tint} />
            <T variant="small" color={c.tint} style={styles.bold}>
              틀린 정보가 있나요? 정보 수정 제안하기
            </T>
          </Pressable>
          <T variant="caption" secondary>
            최종 확인일 {f.lastVerifiedAt ?? '-'}
            {f.dataSource === 'sample' ? ' · 개발용 샘플 데이터' : ''}
          </T>
        </View>
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: insets.bottom + Spacing.three },
        ]}>
        <View style={styles.flex}>
          <T variant="caption" secondary>
            성인 기본
          </T>
          <T variant="title" color={c.tint}>
            {formatPrice(f.baseAdultPrice)}
          </T>
        </View>
        <Button label="길찾기" icon="navigate" onPress={() => openDirections(f)} style={styles.bottomButton} />
      </View>
    </>
  );
}

function InfoRow({ icon, text }: { icon: IconName; text: string }) {
  const c = useColors();
  return (
    <View style={styles.infoRow}>
      <Icon name={icon} size={16} color={c.textSecondary} />
      <T variant="small" secondary style={styles.flex}>
        {text}
      </T>
    </View>
  );
}

function Action({
  icon,
  label,
  onPress,
  color,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
}) {
  const c = useColors();
  const dark = useIsDark();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <View style={[styles.actionIcon, { backgroundColor: c.surface }, cardShadow(dark)]}>
        <Icon name={icon} size={22} color={color ?? c.tint} />
      </View>
      <T variant="small" style={styles.medium}>
        {label}
      </T>
    </Pressable>
  );
}

function PhotoSlider({ f }: { f: Facility }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const height = Math.round(width * 0.72);
  // 실제 사진이 아니라 자리표시 그림이면 알려 준다
  const sample = f.photos.some((p) => p.url.startsWith(PLACEHOLDER_PREFIX));

  return (
    <View>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {f.photos.map((p, i) => (
          <Pressable
            key={`${p.url}-${i}`}
            onPress={() =>
              router.push({ pathname: '/gallery/[id]', params: { id: f.id, start: String(i) } })
            }
            accessibilityRole="imagebutton"
            accessibilityLabel={`사진 ${i + 1}/${f.photos.length}, 크게 보기`}>
            <PhotoView photo={p} seed={f.id} style={{ width, height }} showSampleLabel={false} />
          </Pressable>
        ))}
      </ScrollView>
      {f.photos.length > 1 && (
        <View style={styles.dots} pointerEvents="none">
          {f.photos.map((p, i) => (
            <View key={`${p.url}-${i}`} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
      )}
      {(f.photos.length > 1 || sample) && (
        <View style={styles.counter}>
          <T variant="caption" color="#FFFFFF">
            {f.photos.length > 1 ? `${index + 1} / ${f.photos.length}` : ''}
            {f.photos.length > 1 && sample ? ' · ' : ''}
            {sample ? '샘플 그림' : ''}
          </T>
        </View>
      )}
    </View>
  );
}

function PriceSection({ f }: { f: Facility }) {
  const c = useColors();
  if (f.prices.length === 0) return null;
  const sorted = [...f.prices].sort(
    (a, b) => AUDIENCE_ORDER.indexOf(a.audience) - AUDIENCE_ORDER.indexOf(b.audience),
  );
  return (
    <Section
      title="요금"
      icon="pricetag-outline"
      right={
        f.pricesCheckedAt ? (
          <T variant="caption" secondary>
            {f.pricesCheckedAt} 확인
          </T>
        ) : undefined
      }>
      {sorted.map((p, i) => (
        <View
          key={`${p.label}-${i}`}
          style={[styles.tableRow, { borderBottomColor: c.border }, i === sorted.length - 1 && styles.lastRow]}>
          <T secondary={p.audience === 'extra'}>
            {p.audience === 'extra' ? `추가 · ${p.label}` : p.label}
          </T>
          <T variant="bodyBold">{formatPrice(p.amount)}</T>
        </View>
      ))}
    </Section>
  );
}

function HoursSection({ f }: { f: Facility }) {
  const c = useColors();
  const today = toKst(new Date()).day;
  const todayDate = toKst(new Date()).date;
  const closures = f.closures.filter((cl) => cl.end >= todayDate);

  return (
    <Section
      title="영업시간"
      icon="time-outline"
      right={
        f.hoursCheckedAt ? (
          <T variant="caption" secondary>
            {f.hoursCheckedAt} 확인
          </T>
        ) : undefined
      }>
      {f.is24h ? (
        <T variant="bodyBold">24시간 영업</T>
      ) : (
        WEEK_ORDER.map((d) => {
          const h = f.weeklyHours[d];
          const isToday = d === today;
          return (
            <View key={d} style={[styles.hoursRow, isToday && { backgroundColor: c.tintSoft }]}>
              <T variant={isToday ? 'bodyBold' : 'body'} style={styles.dayCol}>
                {WEEKDAY_LABEL[d]}
                {isToday ? ' (오늘)' : ''}
              </T>
              <T variant={isToday ? 'bodyBold' : 'body'} color={h ? undefined : c.danger}>
                {h ? `${h.open} ~ ${h.close === '00:00' ? '24:00' : h.close}` : '휴무'}
              </T>
            </View>
          );
        })
      )}
      {f.holidayNote ? <T secondary>{f.holidayNote}</T> : null}
      {f.lastEntryMinutes ? <T secondary>마감 {f.lastEntryMinutes}분 전 입장 마감</T> : null}
      {closures.map((cl) => (
        <T key={cl.start} color={c.danger}>
          임시 휴무 {cl.start} ~ {cl.end}
          {cl.reason ? ` (${cl.reason})` : ''}
        </T>
      ))}
    </Section>
  );
}

function BathSection({ f }: { f: Facility }) {
  const items = [
    ...f.bathTypes.map((b) => BATH_TYPE_LABEL[b]),
    ...f.saunaRooms.map((s) => SAUNA_ROOM_LABEL[s]),
    ...(f.hasPrivateBath ? ['가족탕·개별탕'] : []),
  ];
  if (items.length === 0 && !f.springWater) return null;
  return (
    <Section title="탕·시설" icon="water-outline">
      {f.springWater ? (
        <T variant="bodyBold">온천수 사용{f.waterType ? ` · ${f.waterType}` : ''}</T>
      ) : null}
      <Row>
        {items.map((label) => (
          <Chip key={label} label={label} />
        ))}
      </Row>
    </Section>
  );
}

function AmenitySection({ f }: { f: Facility }) {
  const items = f.amenities.map((a) => AMENITY_LABEL[a]);
  const parking =
    f.parkingAvailable === true
      ? `주차 가능${f.parkingFree === true ? ' (무료)' : f.parkingFree === false ? ' (유료)' : ''}`
      : f.parkingAvailable === false
        ? '주차 불가'
        : null;
  if (items.length === 0 && !parking) return null;
  return (
    <Section title="편의시설" icon="sparkles-outline">
      <Row>
        {items.map((label) => (
          <Chip key={label} label={label} />
        ))}
      </Row>
      {parking ? <T>{parking}</T> : null}
    </Section>
  );
}

function PolicySection({ f }: { f: Facility }) {
  const c = useColors();
  const policyColor = (v: PolicyValue) =>
    v === 'allowed' ? c.success : v === 'not_allowed' ? c.danger : c.textSecondary;
  const yesNo = (v: boolean | null | undefined, yes: string, no: string) =>
    v == null ? null : v ? yes : no;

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
    <Section title="이용 정책" icon="shield-checkmark-outline">
      {rows.map((r) => (
        <View key={r.label} style={[styles.tableRow, { borderBottomColor: c.border }]}>
          <T secondary>{r.label}</T>
          <T variant="bodyBold" color={r.color}>
            {r.value}
          </T>
        </View>
      ))}
      <T variant="caption" secondary>
        &apos;확인 필요&apos;는 시설에 아직 확인하지 못한 항목이에요. 방문 전 전화로 확인해 주세요.
      </T>
    </Section>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  bold: { fontWeight: '700' },
  medium: { fontWeight: '600' },
  pressed: { opacity: 0.6 },
  sheet: {
    marginTop: -Radius.xlarge,
    borderTopLeftRadius: Radius.xlarge,
    borderTopRightRadius: Radius.xlarge,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.five,
    paddingBottom: Spacing.two,
    gap: Spacing.two + 2,
  },
  infoRows: { gap: Spacing.one + 2, marginTop: Spacing.one },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  actions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: Spacing.three },
  action: { alignItems: 'center', gap: Spacing.two, minWidth: 64 },
  actionIcon: { width: 52, height: 52, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  dots: {
    position: 'absolute',
    bottom: Radius.xlarge + Spacing.three,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.55)' },
  dotActive: { width: 18, backgroundColor: '#FFFFFF' },
  counter: {
    position: 'absolute',
    right: Spacing.three,
    top: Spacing.three,
    backgroundColor: 'rgba(28,20,16,0.55)',
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.two + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.three,
  },
  lastRow: { borderBottomWidth: 0 },
  hoursRow: {
    flexDirection: 'row',
    paddingVertical: Spacing.one + 2,
    paddingHorizontal: Spacing.two,
    marginHorizontal: -Spacing.two,
    borderRadius: Radius.small,
  },
  dayCol: { width: 80 },
  mapBox: {
    height: 140,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  reviewSoon: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.two },
  stars: { flexDirection: 'row', gap: 2 },
  footer: { padding: Spacing.five, gap: Spacing.two, alignItems: 'center' },
  reportLink: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bottomButton: { minWidth: 150 },
});
