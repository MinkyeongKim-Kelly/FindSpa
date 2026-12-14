// 시설 상세 — 기능정의서 F-07~F-12. 값이 없는 항목은 숨긴다.

import {
  AMENITY_LABEL,
  BATH_TYPE_LABEL,
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  distanceMeters,
  formatDistance,
  formatPrice,
  getOpenStatus,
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

import { OpenBadge } from '@/components/open-badge';
import { PhotoView } from '@/components/photo-view';
import { Chip, Row, Section, T } from '@/components/ui';
import { Radius, Spacing, useColors } from '@/constants/theme';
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
  const { origin, isFavorite, toggleFavorite } = useAppStore();
  const status = getOpenStatus(f);
  const fav = isFavorite(f.id);

  return (
    <>
      <Stack.Screen options={{ title: f.name }} />
      <ScrollView style={{ backgroundColor: c.background }} contentInsetAdjustmentBehavior="automatic">
        <PhotoSlider f={f} />

        <View style={styles.titleBlock}>
          <T variant="small" color={CATEGORY_COLOR[f.categories[0]]} style={styles.bold}>
            {f.categories.map((k) => CATEGORY_LABEL[k]).join(' · ')}
          </T>
          <T variant="title">{f.name}</T>
          <OpenBadge status={status} />
          {f.summary ? <T secondary>{f.summary}</T> : null}
          <T variant="small" secondary>
            {formatDistance(distanceMeters(origin, f))} · {f.address}
          </T>
        </View>

        <View style={[styles.actions, { borderColor: c.border }]}>
          <Action label="길찾기" onPress={() => openDirections(f)} />
          {f.phone ? <Action label="전화" onPress={() => callFacility(f)} /> : null}
          <Action label="공유" onPress={() => shareFacility(f)} />
          <Action
            label={fav ? '♥ 찜' : '♡ 찜'}
            color={fav ? c.danger : undefined}
            onPress={() => toggleFavorite(f.id)}
          />
        </View>

        <PriceSection f={f} />
        <HoursSection f={f} />
        <BathSection f={f} />
        <AmenitySection f={f} />
        <PolicySection f={f} />

        <Section title="위치">
          <T>{f.address}</T>
          {f.nearestStation ? (
            <T secondary>
              {f.nearestStation}
              {f.stationWalkMin ? ` 도보 ${f.stationWalkMin}분` : ''}
            </T>
          ) : null}
          <View style={[styles.mapBox, { backgroundColor: c.backgroundElement }]}>
            <T variant="small" secondary>
              지도는 네이버 지도 키 연결 후 표시돼요
            </T>
          </View>
        </Section>

        <View style={[styles.footer, { borderTopColor: c.backgroundElement }]}>
          <Pressable onPress={() => openPosting('정보 수정 제안', { pathname: '/report/[id]', params: { id: f.id } })} accessibilityRole="link" hitSlop={8}>
            <T variant="small" color={c.tint}>
              틀린 정보가 있나요? 정보 수정 제안하기
            </T>
          </Pressable>
          <T variant="caption" secondary>
            최종 확인일 {f.lastVerifiedAt ?? '-'}
            {f.dataSource === 'sample' ? ' · 개발용 샘플 데이터' : ''}
          </T>
        </View>
      </ScrollView>
    </>
  );
}

function Action({ label, onPress, color }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
      <T variant="bodyBold" color={color}>
        {label}
      </T>
    </Pressable>
  );
}

function PhotoSlider({ f }: { f: Facility }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const height = Math.round(width * 0.62);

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
            <PhotoView photo={p} style={{ width, height }} />
          </Pressable>
        ))}
      </ScrollView>
      {f.photos.length > 1 && (
        <View style={styles.counter}>
          <T variant="caption" color="#FFFFFF">
            {index + 1} / {f.photos.length}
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
      right={
        f.pricesCheckedAt ? (
          <T variant="caption" secondary>
            {f.pricesCheckedAt} 확인
          </T>
        ) : undefined
      }>
      {sorted.map((p, i) => (
        <View key={`${p.label}-${i}`} style={[styles.tableRow, { borderBottomColor: c.border }]}>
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
            <View key={d} style={styles.hoursRow}>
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
    <Section title="탕·시설">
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
    <Section title="편의시설">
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
    <Section title="이용 정책">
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
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.two },
  bold: { fontWeight: '700' },
  titleBlock: { padding: Spacing.four, gap: Spacing.two },
  actions: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  action: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52 },
  pressed: { opacity: 0.6 },
  counter: {
    position: 'absolute',
    right: Spacing.three,
    bottom: Spacing.three,
    backgroundColor: '#00000088',
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.three,
  },
  hoursRow: { flexDirection: 'row' },
  dayCol: { width: 80 },
  mapBox: {
    height: 140,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: { padding: Spacing.four, gap: Spacing.two, borderTopWidth: 8, paddingBottom: Spacing.six },
});
