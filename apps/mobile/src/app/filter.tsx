// 상세 필터 — 기능정의서 F-05, 7장
// 선택 즉시 결과에 반영되고, 마지막 필터는 앱을 다시 켜도 유지된다.

import {
  AMENITY_FILTER_OPTIONS,
  applyFilter,
  BATH_FILTER_OPTIONS,
  CATEGORIES,
  countActiveFilters,
  DISTANCE_OPTIONS,
  EMPTY_FILTER,
  OPEN_FILTER_OPTIONS,
  POLICY_FILTER_OPTIONS,
  PRICE_OPTIONS,
  toggleInList,
} from '@fandspa/shared';
import { router, Stack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Chip, Icon, Row, Section, T } from '@/components/ui';
import { CATEGORY_ICON } from '@/constants/icons';
import { Gutter, Spacing, useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

export default function FilterScreen() {
  const c = useColors();
  const { filter, setFilter, facilities, origin, usingDeviceLocation } = useAppStore();
  const resultCount = applyFilter(facilities, filter, { origin }).length;
  const activeCount = countActiveFilters(filter);

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: c.background }]} edges={['bottom']}>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="닫기" hitSlop={10} style={styles.close}>
              <Icon name="close" size={24} />
            </Pressable>
          ),
          headerTitleAlign: 'center',
        }}
      />
      <ScrollView contentContainerStyle={styles.scroll}>
        <Section first title="시설 유형" icon="business-outline">
          <Row>
            {CATEGORIES.map((cat) => (
              <Chip
                key={cat.key}
                label={cat.label}
                icon={CATEGORY_ICON[cat.key]}
                selected={filter.categories.includes(cat.key)}
                onPress={() => setFilter({ ...filter, categories: toggleInList(filter.categories, cat.key) })}
              />
            ))}
          </Row>
        </Section>

        <Section title="영업 상태" icon="time-outline">
          <Row>
            {OPEN_FILTER_OPTIONS.map((o) => (
              <Chip
                key={o.key}
                label={o.label}
                selected={filter.open === o.key}
                onPress={() => setFilter({ ...filter, open: o.key })}
              />
            ))}
          </Row>
        </Section>

        <Section title="가격대 (성인 기본 요금)" icon="pricetag-outline">
          <Row>
            {PRICE_OPTIONS.map((p) => (
              <Chip
                key={p.label}
                label={p.label}
                selected={filter.priceMin === p.min && filter.priceMax === p.max}
                onPress={() => setFilter({ ...filter, priceMin: p.min, priceMax: p.max })}
              />
            ))}
          </Row>
        </Section>

        <Section title="탕·시설" icon="water-outline">
          <Row>
            {BATH_FILTER_OPTIONS.map((o) => (
              <Chip
                key={o.key}
                label={o.label}
                selected={filter.baths.includes(o.key)}
                onPress={() => setFilter({ ...filter, baths: toggleInList(filter.baths, o.key) })}
              />
            ))}
          </Row>
        </Section>

        <Section title="편의시설" icon="sparkles-outline">
          <Row>
            {AMENITY_FILTER_OPTIONS.map((o) => (
              <Chip
                key={o.key}
                label={o.label}
                selected={filter.amenities.includes(o.key)}
                onPress={() => setFilter({ ...filter, amenities: toggleInList(filter.amenities, o.key) })}
              />
            ))}
          </Row>
        </Section>

        <Section title="이용 정책" icon="shield-checkmark-outline">
          <Row>
            {POLICY_FILTER_OPTIONS.map((o) => (
              <Chip
                key={o.key}
                label={o.label}
                selected={filter.policies.includes(o.key)}
                onPress={() => setFilter({ ...filter, policies: toggleInList(filter.policies, o.key) })}
              />
            ))}
          </Row>
          <T variant="caption" secondary>
            &apos;확인 필요&apos; 상태인 시설은 포함되지 않아요.
          </T>
        </Section>

        <Section title={`거리${usingDeviceLocation ? '' : ' (서울 시청 기준)'}`} icon="navigate-outline">
          <Row>
            {DISTANCE_OPTIONS.map((d) => (
              <Chip
                key={d.label}
                label={d.label}
                selected={filter.maxDistance === d.meters}
                onPress={() => setFilter({ ...filter, maxDistance: d.meters })}
              />
            ))}
          </Row>
        </Section>
        <T variant="caption" secondary style={styles.rule}>
          같은 항목 안에서는 하나만 맞아도 되고, 다른 항목끼리는 모두 맞아야 해요.
        </T>
      </ScrollView>

      <View style={[styles.bottom, { borderTopColor: c.border, backgroundColor: c.surface }]}>
        <Pressable
          onPress={() => setFilter(EMPTY_FILTER)}
          disabled={activeCount === 0}
          accessibilityRole="button"
          accessibilityState={{ disabled: activeCount === 0 }}
          hitSlop={8}
          style={[styles.reset, activeCount === 0 && styles.disabled]}>
          <T variant="bodyBold" style={styles.underline}>
            전체 해제{activeCount ? ` (${activeCount})` : ''}
          </T>
        </Pressable>
        <Button label={`${resultCount}곳 보기`} onPress={() => router.back()} style={styles.show} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: Spacing.two },
  rule: { paddingHorizontal: Gutter, paddingVertical: Spacing.four, textAlign: 'center' },
  close: { paddingHorizontal: Spacing.two },
  reset: { flex: 1, paddingVertical: Spacing.two },
  disabled: { opacity: 0.35 },
  underline: { textDecorationLine: 'underline' },
  show: { minWidth: 160 },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Gutter,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
