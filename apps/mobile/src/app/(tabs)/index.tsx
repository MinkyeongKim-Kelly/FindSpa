// 홈 (지도 탐색 + 목록) — 기능정의서 F-01~F-03, F-05, F-06
// 지도는 네이버 지도 키 발급 후 붙인다 (PLAN.md C1). 지금은 목록이 기본.

import { applyFilter, sortFacilities } from '@fandspa/shared';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FacilityList } from '@/components/facility-list';
import { CategoryTabs, FilterSortBar } from '@/components/list-toolbar';
import { Chip, T } from '@/components/ui';
import { Radius, Spacing, useColors } from '@/constants/theme';
import { DATA_MODE } from '@/data/source';
import { useAppStore } from '@/store/app-store';

type ViewMode = 'list' | 'map';

export default function HomeScreen() {
  const c = useColors();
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
      <Pressable
        onPress={() => router.navigate('/search')}
        accessibilityRole="search"
        style={[styles.searchBox, { backgroundColor: c.backgroundElement }]}>
        <T secondary>시설명, 지역, 역 이름 검색</T>
      </Pressable>
      <CategoryTabs />
      <FilterSortBar
        resultCount={results.length}
        right={
          <Chip
            label={mode === 'list' ? '지도' : '목록'}
            onPress={() => setMode(mode === 'list' ? 'map' : 'list')}
          />
        }
      />
      {loadError && (
        <View style={[styles.errorBox, { backgroundColor: c.backgroundElement }]}>
          <T variant="small">{loadError}</T>
          <Chip label="다시 시도" onPress={reloadData} />
        </View>
      )}
      {DATA_MODE === 'sample' && (
        <T variant="caption" secondary style={styles.notice}>
          개발용 샘플 데이터예요. 실제 시설이 아닙니다.
        </T>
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
          <View style={[styles.mapPlaceholder, { backgroundColor: c.backgroundElement }]}>
            <T variant="heading">지도 준비 중</T>
            <T secondary style={styles.centerText}>
              네이버 지도 키를 연결하면 이 자리에 지도와 시설 핀이 표시돼요.
            </T>
            <Chip
              label={usingDeviceLocation ? '내 위치 다시 찾기' : '현재 위치 사용'}
              onPress={refreshLocation}
            />
            {locationStatus === 'denied' && (
              <T variant="small" secondary style={styles.centerText}>
                위치 권한이 꺼져 있어 서울 시청 기준으로 보여드려요. 내 정보 → 설정에서 켤 수 있어요.
              </T>
            )}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { gap: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.two },
  searchBox: {
    marginHorizontal: Spacing.four,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderRadius: Radius.medium,
  },
  notice: { paddingHorizontal: Spacing.four },
  errorBox: {
    marginHorizontal: Spacing.four,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    gap: Spacing.two,
    alignItems: 'flex-start',
  },
  mapPlaceholder: {
    flex: 1,
    margin: Spacing.four,
    borderRadius: Radius.large,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.five,
  },
  centerText: { textAlign: 'center' },
});
