// 홈 — 기능정의서 F-01~F-03, F-05, F-06
// 목록 보기: 위치·인사말 → 검색창 → 카테고리 타일 → 추천 가로 줄(지금 영업 중·24시간·1만원 이하) → 전체 목록
// 지도 보기: 화면 가득 지도 + 위에 검색창·카테고리, 아래 가운데 "목록" 버튼 (components/map)
// 데이터를 받는 동안에는 같은 자리에 스켈레톤(회색 모양)을 보여 준다.

import {
  applyFilter,
  CATEGORIES,
  countActiveFilters,
  distanceMeters,
  EMPTY_FILTER,
  getOpenStatus,
  sortFacilities,
  type Category,
  type Facility,
  type FilterState,
} from '@fandspa/shared';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FacilityCard, FacilityCardSkeleton } from '@/components/facility-card';
import { FacilityList } from '@/components/facility-list';
import { FilterSortBar, QuickFilters } from '@/components/list-toolbar';
import { MapExplore } from '@/components/map/map-explore';
import { Button, FadeIn, Icon, SectionHeader, T, type IconName } from '@/components/ui';
import { CATEGORY_ICON } from '@/constants/icons';
import { Gutter, Radius, Spacing, cardShadow, useColors, useIsDark } from '@/constants/theme';
import { DATA_MODE } from '@/data/source';
import { useAppStore } from '@/store/app-store';

type ViewMode = 'list' | 'map';

const CARD_WIDTH = 220;
const SECTION_MAX = 8;

export default function HomeScreen() {
  const c = useColors();
  const {
    facilities,
    filter,
    setFilter,
    sort,
    origin,
    refreshLocation,
    locationStatus,
    usingDeviceLocation,
    loadError,
    reloadData,
    loading,
  } = useAppStore();
  const [mode, setMode] = useState<ViewMode>('list');

  // 첫 진입 시 현재 위치 요청 (거부하면 서울 시청 기준)
  useEffect(() => {
    if (locationStatus === 'unknown') refreshLocation();
  }, [locationStatus, refreshLocation]);

  const results = useMemo(
    () => sortFacilities(applyFilter(facilities, filter, { origin }), sort, origin),
    [facilities, filter, sort, origin],
  );

  // 추천 줄은 고른 카테고리만 따르고(다른 필터와 무관), 가까운 순으로 보여 준다
  const sections = useMemo(() => {
    const base = sortFacilities(
      applyFilter(facilities, { ...EMPTY_FILTER, categories: filter.categories }, { origin }),
      'distance',
      origin,
    );
    const pick = (fn: (f: Facility) => boolean) => base.filter(fn).slice(0, SECTION_MAX);
    return [
      {
        key: 'open',
        title: '지금 문 연 가까운 곳',
        subtitle: '영업 중인 곳만 가까운 순으로',
        items: pick((f) => getOpenStatus(f).state === 'open'),
        apply: (f: FilterState): FilterState => ({ ...f, open: 'open_now' }),
      },
      {
        key: '24h',
        title: '밤새 쉬어 가는 24시간',
        subtitle: '늦은 밤에도 문 여는 곳',
        items: pick((f) => f.is24h),
        apply: (f: FilterState): FilterState => ({ ...f, open: '24h' }),
      },
      {
        key: 'cheap',
        title: '만 원으로 개운하게',
        subtitle: '성인 1인 1만원 이하',
        items: base
          .filter((f) => f.baseAdultPrice <= 10000)
          .sort(
            (a, b) =>
              a.baseAdultPrice - b.baseAdultPrice || distanceMeters(origin, a) - distanceMeters(origin, b),
          )
          .slice(0, SECTION_MAX),
        apply: (f: FilterState): FilterState => ({ ...f, priceMin: null, priceMax: 10000 }),
      },
    ].filter((s) => s.items.length >= 2);
  }, [facilities, filter.categories, origin]);

  const otherFilters = countActiveFilters({ ...filter, categories: [] });

  const header = (
    <View style={styles.header}>
      <TopBar />
      <T variant="display" style={styles.greeting}>
        오늘은 어디서{'\n'}몸을 녹여볼까요?
      </T>
      <SearchBar />
      <CategoryTiles />

      {loadError && (
        <View style={[styles.errorBox, { backgroundColor: c.tintSoft }]}>
          <View style={styles.row}>
            <Icon name="cloud-offline-outline" size={16} color={c.danger} />
            <T variant="small" style={styles.flex}>
              {loadError}
            </T>
          </View>
          <Button label="다시 시도" kind="secondary" icon="refresh" onPress={reloadData} />
        </View>
      )}

      {DATA_MODE === 'sample' && (
        <View style={[styles.sampleNote, { backgroundColor: c.backgroundElement }]}>
          <Icon name="information-circle-outline" size={15} color={c.textSecondary} />
          <T variant="caption" secondary style={styles.flex}>
            개발용 샘플 시설이에요. 이름·정보는 실제와 다르고 사진은 예시 사진이에요.
          </T>
        </View>
      )}

      {otherFilters === 0 &&
        (loading
          ? ['지금 문 연 가까운 곳', '밤새 쉬어 가는 24시간'].map((title) => (
              <View key={title} style={styles.section}>
                <SectionHeader title={title} style={styles.gutter} />
                <View style={styles.skeletonRow}>
                  <FacilityCardSkeleton variant="medium" width={CARD_WIDTH} />
                  <FacilityCardSkeleton variant="medium" width={CARD_WIDTH} />
                </View>
              </View>
            ))
          : sections.map((s, i) => (
              <FadeIn key={s.key} delay={i * 80} style={styles.section}>
                <SectionHeader
                  title={s.title}
                  subtitle={s.subtitle}
                  action="모두 보기"
                  onAction={() => setFilter(s.apply(filter))}
                  style={styles.gutter}
                />
                <FlatList
                  horizontal
                  data={s.items}
                  keyExtractor={(f) => f.id}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.carousel}
                  snapToInterval={CARD_WIDTH + Spacing.three}
                  decelerationRate="fast"
                  renderItem={({ item }) => <FacilityCard facility={item} variant="medium" width={CARD_WIDTH} />}
                />
              </FadeIn>
            )))}

      <View style={[styles.listHead, { borderTopColor: c.backgroundElement }]}>
        <SectionHeader
          title={otherFilters ? '조건에 맞는 시설' : usingDeviceLocation ? '내 주변 전체' : '서울 시청 주변 전체'}
          style={styles.gutter}
        />
        <QuickFilters />
        <FilterSortBar resultCount={results.length} />
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: c.background }]} edges={['top']}>
      {mode === 'list' ? (
        <FacilityList
          data={loading ? [] : results}
          loading={loading}
          header={header}
          relaxBase={facilities}
          filter={filter}
        />
      ) : (
        <MapExplore
          facilities={results}
          origin={origin}
          usingDeviceLocation={usingDeviceLocation}
          onPressLocation={refreshLocation}
          locationDenied={locationStatus === 'denied'}
          header={
            <View style={styles.mapHeader}>
              <SearchBar floating />
              <CategoryChipsFloating />
            </View>
          }
        />
      )}
      <ModeToggle mode={mode} onToggle={() => setMode(mode === 'list' ? 'map' : 'list')} />
    </SafeAreaView>
  );
}

/** 맨 위: 기준 위치 + 공지 종 */
function TopBar() {
  const c = useColors();
  const { usingDeviceLocation, refreshLocation, newNoticeCount } = useAppStore();
  return (
    <View style={[styles.topBar, styles.gutter]}>
      <Pressable
        onPress={refreshLocation}
        accessibilityRole="button"
        accessibilityLabel={usingDeviceLocation ? '내 위치 다시 찾기' : '현재 위치 사용하기'}
        hitSlop={8}
        style={styles.place}>
        <Icon name="navigate" size={14} color={c.tint} />
        <T variant="bodyBold">{usingDeviceLocation ? '내 주변' : '서울 시청 주변'}</T>
        <Icon name="chevron-down" size={14} color={c.textSecondary} />
      </Pressable>
      <Pressable
        onPress={() => router.push('/notices')}
        accessibilityRole="button"
        accessibilityLabel={newNoticeCount ? `공지사항, 새 공지 ${newNoticeCount}개` : '공지사항'}
        hitSlop={8}
        style={styles.bell}>
        <Icon name="notifications-outline" size={23} />
        {newNoticeCount > 0 && (
          <View style={[styles.bellDot, { backgroundColor: c.tint, borderColor: c.background }]} />
        )}
      </Pressable>
    </View>
  );
}

/** 검색창(누르면 검색 탭) + 오른쪽 필터 버튼 */
function SearchBar({ floating }: { floating?: boolean }) {
  const c = useColors();
  const dark = useIsDark();
  const { filter } = useAppStore();
  const count = countActiveFilters(filter);
  const raised = [{ backgroundColor: c.surface }, cardShadow(dark, 'float')];
  return (
    <View style={[styles.searchRow, styles.gutter]}>
      <Pressable
        onPress={() => router.navigate('/search')}
        accessibilityRole="search"
        accessibilityLabel="시설명, 지역, 역 이름 검색"
        style={({ pressed }) => [
          styles.searchBox,
          floating ? raised : { backgroundColor: c.backgroundElement },
          pressed && styles.pressed,
        ]}>
        <Icon name="search" size={19} color={c.text} />
        <T secondary numberOfLines={1} style={styles.flex}>
          찜질방, 지역, 역 이름 검색
        </T>
      </Pressable>
      <Pressable
        onPress={() => router.push('/filter')}
        accessibilityRole="button"
        accessibilityLabel={count ? `필터, ${count}개 적용됨` : '필터'}
        style={({ pressed }) => [
          styles.filterButton,
          floating ? raised : { backgroundColor: c.surface, borderColor: c.border, borderWidth: 1 },
          pressed && styles.pressed,
        ]}>
        <Icon name="options-outline" size={20} />
        {count > 0 && (
          <View style={[styles.countBadge, { backgroundColor: c.text }]}>
            <T variant="caption" color={c.background} style={styles.countText}>
              {count}
            </T>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const SHORT_LABEL: Partial<Record<Category, string>> = { hotel_spa: '호텔 스파', private_bath: '가족탕' };

/** 카테고리 타일 (가로로 넘김). 다시 누르면 해제 */
function CategoryTiles() {
  const c = useColors();
  const { filter, setFilter } = useAppStore();
  const tiles: { key: Category | null; label: string; icon: IconName }[] = [
    { key: null, label: '전체', icon: 'apps-outline' },
    ...CATEGORIES.map((cat) => ({ key: cat.key, label: SHORT_LABEL[cat.key] ?? cat.label, icon: CATEGORY_ICON[cat.key] })),
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tiles}>
      {tiles.map((t) => {
        const on =
          t.key === null
            ? filter.categories.length === 0
            : filter.categories.length === 1 && filter.categories[0] === t.key;
        return (
          <Pressable
            key={t.label}
            onPress={() => setFilter({ ...filter, categories: t.key && !on ? [t.key] : [] })}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.label}
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
            <View
              style={[
                styles.tileIcon,
                on
                  ? { backgroundColor: c.tintSoft, borderColor: c.tint }
                  : { backgroundColor: c.backgroundElement, borderColor: 'transparent' },
              ]}>
              <Icon name={t.icon} size={24} color={on ? c.tint : c.text} />
            </View>
            <T
              variant="caption"
              color={on ? c.tint : c.text}
              style={on ? styles.bold : styles.medium}
              numberOfLines={1}>
              {t.label}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** 지도 위에 띄우는 카테고리 알약 줄 */
function CategoryChipsFloating() {
  const c = useColors();
  const dark = useIsDark();
  const { filter, setFilter } = useAppStore();
  const items: { key: Category | null; label: string }[] = [{ key: null, label: '전체' }, ...CATEGORIES];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.floatChips}>
      {items.map((cat) => {
        const on =
          cat.key === null
            ? filter.categories.length === 0
            : filter.categories.length === 1 && filter.categories[0] === cat.key;
        return (
          <Pressable
            key={cat.label}
            onPress={() => setFilter({ ...filter, categories: cat.key && !on ? [cat.key] : [] })}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.floatChip, { backgroundColor: on ? c.text : c.surface }, cardShadow(dark)]}>
            {cat.key && <Icon name={CATEGORY_ICON[cat.key]} size={14} color={on ? c.background : c.text} />}
            <T variant="small" color={on ? c.background : c.text} style={styles.semibold}>
              {cat.label}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** 아래 가운데 떠 있는 지도/목록 전환 알약 */
function ModeToggle({ mode, onToggle }: { mode: ViewMode; onToggle: () => void }) {
  const c = useColors();
  const dark = useIsDark();
  return (
    <View style={styles.toggleWrap} pointerEvents="box-none">
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={mode === 'list' ? '지도로 보기' : '목록으로 보기'}
        style={({ pressed }) => [
          styles.toggle,
          { backgroundColor: c.text },
          cardShadow(dark, 'float'),
          pressed && styles.togglePressed,
        ]}>
        <Icon name={mode === 'list' ? 'map' : 'list'} size={16} color={c.background} />
        <T variant="small" color={c.background} style={styles.bold}>
          {mode === 'list' ? '지도' : '목록'}
        </T>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  bold: { fontWeight: '700' },
  semibold: { fontWeight: '600' },
  medium: { fontWeight: '500' },
  pressed: { opacity: 0.75 },
  gutter: { paddingHorizontal: Gutter },
  header: { paddingTop: Spacing.two, gap: Spacing.four },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 40 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  bell: { padding: 4 },
  bellDot: { position: 'absolute', top: 3, right: 4, width: 9, height: 9, borderRadius: 5, borderWidth: 2 },
  greeting: { paddingHorizontal: Gutter, marginTop: -4 },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    paddingHorizontal: Spacing.four,
    height: 52,
    borderRadius: Radius.pill,
  },
  filterButton: {
    width: 52,
    height: 52,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 10, lineHeight: 12, fontWeight: '700' },
  tiles: { paddingHorizontal: Gutter - 4, gap: 2 },
  tile: { width: 70, alignItems: 'center', gap: 6 },
  tileIcon: {
    width: 56,
    height: 56,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleNote: {
    marginHorizontal: Gutter,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.medium,
  },
  errorBox: { marginHorizontal: Gutter, padding: Spacing.three, borderRadius: Radius.medium, gap: Spacing.three },
  section: { gap: Spacing.three, marginTop: Spacing.two },
  carousel: { paddingHorizontal: Gutter, gap: Spacing.three },
  skeletonRow: { flexDirection: 'row', gap: Spacing.three, paddingHorizontal: Gutter },
  listHead: {
    marginTop: Spacing.four,
    paddingTop: Spacing.five,
    borderTopWidth: 8,
    gap: Spacing.three,
    paddingBottom: Spacing.two,
  },
  mapHeader: { gap: Spacing.two + 2, paddingTop: Spacing.two },
  floatChips: { paddingHorizontal: Gutter, gap: Spacing.two, paddingBottom: 8 },
  floatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 13,
    borderRadius: Radius.pill,
  },
  toggleWrap: { position: 'absolute', left: 0, right: 0, bottom: Spacing.five, alignItems: 'center' },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    paddingHorizontal: Spacing.five,
    borderRadius: Radius.pill,
  },
  togglePressed: { transform: [{ scale: 0.96 }] },
});
