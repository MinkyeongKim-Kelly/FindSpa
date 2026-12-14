// 카테고리 칩 + 빠른 필터 칩 + 결과 수·정렬 (홈·검색 결과에서 공통 사용)

import {
  CATEGORIES,
  countActiveFilters,
  SORT_OPTIONS,
  toggleInList,
  type Category,
  type FilterState,
} from '@fandspa/shared';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CATEGORY_ICON } from '@/constants/icons';
import { Gutter, Spacing, useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

import { Chip, Icon, T, type IconName } from './ui';

export function CategoryTabs() {
  const { filter, setFilter } = useAppStore();
  const select = (key: Category | null) =>
    setFilter({ ...filter, categories: key ? [key] : [] });

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}>
      <Chip label="전체" icon="apps-outline" selected={filter.categories.length === 0} onPress={() => select(null)} />
      {CATEGORIES.map((cat) => (
        <Chip
          key={cat.key}
          label={cat.label}
          icon={CATEGORY_ICON[cat.key]}
          selected={filter.categories.includes(cat.key)}
          onPress={() => select(filter.categories.length === 1 && filter.categories[0] === cat.key ? null : cat.key)}
        />
      ))}
    </ScrollView>
  );
}

/** 결과 수 + 정렬 (필터는 검색창 옆 버튼·빠른 필터 칩으로) */
export function FilterSortBar({ resultCount, right }: { resultCount: number; right?: ReactNode }) {
  const c = useColors();
  const { sort, setSort, usingDeviceLocation } = useAppStore();
  const sortLabel = SORT_OPTIONS.find((s) => s.key === sort)?.label ?? '';

  const chooseSort = () => {
    // 웹에는 선택 창(Alert)이 없으므로 차례로 바꾼다
    if (Platform.OS === 'web') {
      const i = SORT_OPTIONS.findIndex((s) => s.key === sort);
      setSort(SORT_OPTIONS[(i + 1) % SORT_OPTIONS.length].key);
      return;
    }
    Alert.alert('정렬', undefined, [
      ...SORT_OPTIONS.map((s) => ({ text: s.label, onPress: () => setSort(s.key) })),
      { text: '취소', style: 'cancel' as const },
    ]);
  };

  return (
    <View style={styles.bar}>
      <T variant="small" secondary style={styles.count}>
        <T variant="small" style={styles.bold}>
          {resultCount}곳
        </T>
        {sort === 'distance' && !usingDeviceLocation ? ' · 서울 시청 기준' : ''}
      </T>
      {right}
      <Pressable
        onPress={chooseSort}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`정렬: ${sortLabel}, 바꾸기`}
        style={styles.sortButton}>
        <Icon name="swap-vertical" size={15} color={c.text} />
        <T variant="small" style={styles.semibold}>
          {sortLabel}
        </T>
      </Pressable>
    </View>
  );
}

/** 자주 쓰는 조건을 한 번에 켜고 끄는 칩 (영업 중·24시간·1만원 이하·노천탕·수면실·무료 주차) */
export function QuickFilters() {
  const { filter, setFilter } = useAppStore();
  const items: { label: string; icon: IconName; on: boolean; toggle: () => FilterState }[] = [
    {
      label: '영업 중',
      icon: 'time-outline',
      on: filter.open === 'open_now',
      toggle: () => ({ ...filter, open: filter.open === 'open_now' ? 'all' : 'open_now' }),
    },
    {
      label: '24시간',
      icon: 'moon-outline',
      on: filter.open === '24h',
      toggle: () => ({ ...filter, open: filter.open === '24h' ? 'all' : '24h' }),
    },
    {
      label: '1만원 이하',
      icon: 'pricetag-outline',
      on: filter.priceMax === 10000 && filter.priceMin === null,
      toggle: () =>
        filter.priceMax === 10000 && filter.priceMin === null
          ? { ...filter, priceMax: null }
          : { ...filter, priceMin: null, priceMax: 10000 },
    },
    {
      label: '노천탕',
      icon: 'leaf-outline',
      on: filter.baths.includes('outdoor'),
      toggle: () => ({ ...filter, baths: toggleInList(filter.baths, 'outdoor') }),
    },
    {
      label: '수면실',
      icon: 'bed-outline',
      on: filter.amenities.includes('sleeping_room'),
      toggle: () => ({ ...filter, amenities: toggleInList(filter.amenities, 'sleeping_room') }),
    },
  ];
  const count = countActiveFilters(filter);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      <Chip
        label={count ? `필터 ${count}` : '필터'}
        icon="options-outline"
        selected={count > 0}
        onPress={() => router.push('/filter')}
        accessibilityLabel={count ? `상세 필터, ${count}개 적용됨` : '상세 필터'}
      />
      {items.map((it) => (
        <Chip key={it.label} label={it.label} icon={it.icon} selected={it.on} onPress={() => setFilter(it.toggle())} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chips: { gap: Spacing.two, paddingHorizontal: Gutter },
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Gutter },
  sortButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  bold: { fontWeight: '700' },
  semibold: { fontWeight: '600' },
  count: { flex: 1 },
});
