// 카테고리 탭 + 필터 버튼 + 정렬 (홈·검색 결과에서 공통 사용)

import {
  CATEGORIES,
  countActiveFilters,
  SORT_OPTIONS,
  type Category,
} from '@fandspa/shared';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Radius, Spacing, useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

import { Chip, Icon, T } from './ui';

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
          color={cat.color}
          selected={filter.categories.includes(cat.key)}
          onPress={() => select(filter.categories.length === 1 && filter.categories[0] === cat.key ? null : cat.key)}
        />
      ))}
    </ScrollView>
  );
}

export function FilterSortBar({ resultCount, right }: { resultCount: number; right?: ReactNode }) {
  const c = useColors();
  const { filter, sort, setSort, usingDeviceLocation } = useAppStore();
  const count = countActiveFilters(filter);
  const sortLabel = SORT_OPTIONS.find((s) => s.key === sort)?.label ?? '';

  const chooseSort = () =>
    Alert.alert('정렬', undefined, [
      ...SORT_OPTIONS.map((s) => ({ text: s.label, onPress: () => setSort(s.key) })),
      { text: '취소', style: 'cancel' as const },
    ]);

  return (
    <View style={styles.bar}>
      <Pressable
        onPress={() => router.push('/filter')}
        accessibilityRole="button"
        accessibilityLabel={`필터, ${count}개 적용됨`}
        style={[
          styles.barButton,
          count ? { borderColor: c.tint, backgroundColor: c.tintSoft } : { borderColor: c.border, backgroundColor: c.surface },
        ]}>
        <Icon name="options-outline" size={16} color={count ? c.tint : c.text} />
        <T variant="small" color={count ? c.tint : c.text} style={styles.bold}>
          필터{count ? ` ${count}` : ''}
        </T>
      </Pressable>
      <Pressable
        onPress={chooseSort}
        accessibilityRole="button"
        accessibilityLabel={`정렬: ${sortLabel}`}
        style={[styles.barButton, { borderColor: c.border, backgroundColor: c.surface }]}>
        <Icon name="swap-vertical-outline" size={16} />
        <T variant="small" style={styles.medium}>
          {sortLabel}
        </T>
      </Pressable>
      <T variant="small" secondary style={styles.count}>
        {resultCount}곳{sort === 'distance' && !usingDeviceLocation ? ' · 서울 시청 기준' : ''}
      </T>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { gap: Spacing.two, paddingHorizontal: Spacing.four },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
  },
  barButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  bold: { fontWeight: '700' },
  medium: { fontWeight: '500' },
  count: { flex: 1 },
});
