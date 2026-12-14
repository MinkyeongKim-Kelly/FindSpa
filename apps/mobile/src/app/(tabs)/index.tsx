// 홈 (지도 탐색 + 목록) — 기능정의서 F-01~F-03, F-05, F-06
// 지도 보기는 components/map. 네이버 지도 키 발급 전에는 배경 지도 없는 임시 지도로 동작한다 (PLAN.md C1).

import { applyFilter, sortFacilities } from '@fandspa/shared';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FacilityList } from '@/components/facility-list';
import { MapExplore } from '@/components/map/map-explore';
import { CategoryTabs, FilterSortBar } from '@/components/list-toolbar';
import { Badge, Button, Icon, IconButton, T } from '@/components/ui';
import { Radius, Spacing, cardShadow, useColors, useIsDark } from '@/constants/theme';
import { DATA_MODE } from '@/data/source';
import { useAppStore } from '@/store/app-store';

type ViewMode = 'list' | 'map';

export default function HomeScreen() {
  const c = useColors();
  const dark = useIsDark();
  const {
    facilities,
    filter,
    sort,
    origin,
    refreshLocation,
    locationStatus,
    usingDeviceLocation,
    loadError,
    reloadData,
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

  const header = (
    <View style={styles.header}>
      <View style={styles.greetRow}>
        <View style={styles.flex}>
          <View style={styles.place}>
            <Icon name="navigate" size={13} color={c.tint} />
            <T variant="small" color={c.tint} style={styles.bold}>
              {usingDeviceLocation ? '내 주변' : '서울 시청 주변'}
            </T>
          </View>
          {mode === 'list' && <T variant="display">오늘은 어디서{'\n'}몸을 녹여볼까요?</T>}
        </View>
        <IconButton
          icon={mode === 'list' ? 'map-outline' : 'list-outline'}
          label={mode === 'list' ? '지도로 보기' : '목록으로 보기'}
          kind="surface"
          size={44}
          onPress={() => setMode(mode === 'list' ? 'map' : 'list')}
        />
      </View>
      <Pressable
        onPress={() => router.navigate('/search')}
        accessibilityRole="search"
        accessibilityLabel="시설명, 지역, 역 이름 검색"
        style={({ pressed }) => [
          styles.searchBox,
          { backgroundColor: c.surface, borderColor: c.border },
          cardShadow(dark),
          pressed && styles.pressed,
        ]}>
        <Icon name="search" size={18} color={c.tint} />
        <T secondary>시설명, 지역, 역 이름 검색</T>
      </Pressable>
      <CategoryTabs />
      <FilterSortBar resultCount={results.length} />
      {loadError && (
        <View style={[styles.errorBox, { backgroundColor: c.surface, borderColor: c.danger }]}>
          <View style={styles.place}>
            <Icon name="cloud-offline-outline" size={16} color={c.danger} />
            <T variant="small" style={styles.flex}>
              {loadError}
            </T>
          </View>
          <Button label="다시 시도" kind="secondary" icon="refresh" onPress={reloadData} />
        </View>
      )}
      {DATA_MODE === 'sample' && mode === 'list' && (
        <Badge icon="flask-outline" label="개발용 샘플 데이터예요 · 실제 시설이 아닙니다" style={styles.notice} />
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: c.background }]} edges={['top']}>
      {mode === 'list' ? (
        <FacilityList data={results} header={header} relaxBase={facilities} filter={filter} />
      ) : (
        <View style={styles.flex}>
          {header}
          {locationStatus === 'denied' && (
            <T variant="caption" secondary style={styles.hint}>
              위치 권한이 꺼져 있어 서울 시청 기준이에요 · 내 정보 → 설정에서 켜기
            </T>
          )}
          <MapExplore
            facilities={results}
            origin={origin}
            usingDeviceLocation={usingDeviceLocation}
            onPressLocation={refreshLocation}
          />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  pressed: { opacity: 0.8 },
  header: { gap: Spacing.three + 2, paddingTop: Spacing.three, paddingBottom: Spacing.three },
  greetRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  place: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, marginBottom: Spacing.one },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    marginHorizontal: Spacing.four,
    paddingHorizontal: Spacing.four,
    minHeight: 52,
    borderRadius: Radius.large,
    borderWidth: StyleSheet.hairlineWidth,
  },
  notice: { marginHorizontal: Spacing.four },
  hint: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.two },
  errorBox: {
    marginHorizontal: Spacing.four,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: 1,
    gap: Spacing.three,
  },
});
