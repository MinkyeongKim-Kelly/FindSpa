// 시설 목록 + 결과 0건일 때 조건 완화 제안 (기능정의서 7장 규칙)

import {
  clearGroup,
  suggestRelaxations,
  type Facility,
  type FilterState,
} from '@fandspa/shared';
import type { ReactElement } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

import { FacilityCard, FacilityCardSkeleton } from './facility-card';
import { Chip, EmptyState, Row } from './ui';

export function FacilityList({
  data,
  header,
  emptyTitle = '조건에 맞는 시설이 없어요',
  /** 0건일 때 해제 제안을 계산할 필터 적용 전 목록 */
  relaxBase,
  filter,
  empty,
  loading,
}: {
  data: Facility[];
  header?: ReactElement;
  emptyTitle?: string;
  /** 0건일 때 보여 줄 화면을 직접 정할 때 (찜 목록 등) */
  empty?: ReactElement;
  relaxBase?: Facility[];
  filter?: FilterState;
  /** 데이터를 받는 중이면 스켈레톤 카드 */
  loading?: boolean;
}) {
  return (
    <FlatList
      data={data}
      keyExtractor={(f) => f.id}
      renderItem={({ item }) => <FacilityCard facility={item} />}
      ListHeaderComponent={header}
      ListEmptyComponent={
        loading ? (
          <View>
            <FacilityCardSkeleton />
            <FacilityCardSkeleton />
          </View>
        ) : (
          (empty ?? <EmptyResult title={emptyTitle} base={relaxBase} filter={filter} />)
        )
      }
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
    />
  );
}

function EmptyResult({
  title,
  base,
  filter,
}: {
  title: string;
  base?: Facility[];
  filter?: FilterState;
}) {
  const { setFilter, origin } = useAppStore();
  const suggestions = base && filter ? suggestRelaxations(base, filter, { origin }) : [];

  return (
    <View>
      <EmptyState icon={filter ? 'search-outline' : 'leaf-outline'} title={title} message={filter ? '조건을 줄여 보세요.' : undefined} />
      {filter ? (
        <>
          {suggestions.length > 0 && (
            <Row style={styles.center}>
              {suggestions.map((s) => (
                <Chip
                  key={s.group}
                  label={`${s.label} 해제 (${s.count}곳)`}
                  onPress={() => setFilter(clearGroup(filter, s.group))}
                />
              ))}
            </Row>
          )}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // 아래쪽은 떠 있는 지도 버튼에 가리지 않게 넉넉히
  content: { paddingTop: Spacing.one, paddingBottom: 96 },
  center: { justifyContent: 'center', paddingHorizontal: Spacing.four, marginTop: -Spacing.five },
});
