// 찜 목록 — 기능정의서 F-14
// 로그인 연결 전에는 이 휴대폰에만 저장한다. 로그인 후 서버와 동기화 (PLAN.md D 단계).

import { sortFacilities, type Facility } from '@fandspa/shared';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FacilityList } from '@/components/facility-list';
import { Badge, Button, Chip, EmptyState, Row, T } from '@/components/ui';
import { Gutter, Spacing, useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

type SavedSort = 'saved' | 'distance' | 'price';

const SORTS: { key: SavedSort; label: string }[] = [
  { key: 'saved', label: '최근 찜한 순' },
  { key: 'distance', label: '거리순' },
  { key: 'price', label: '가격 낮은순' },
];

export default function SavedScreen() {
  const c = useColors();
  const { favorites, getFacility, origin } = useAppStore();
  const [sort, setSort] = useState<SavedSort>('saved');

  const list = useMemo(() => {
    const items = favorites.map(getFacility).filter((f): f is Facility => !!f);
    return sort === 'saved' ? items : sortFacilities(items, sort, origin);
  }, [favorites, getFacility, sort, origin]);

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: c.background }]} edges={['top']}>
      <FacilityList
        data={list}
        empty={
          <EmptyState
            icon="heart-outline"
            title="아직 찜한 곳이 없어요"
            message="마음에 드는 시설의 하트를 누르면 여기에 모아 둘게요."
            action={<Button label="시설 둘러보기" icon="compass-outline" onPress={() => router.navigate('/')} />}
          />
        }
        header={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <T variant="display">찜</T>
              {list.length > 0 && <Badge label={`${list.length}곳`} tone="neutral" />}
            </View>
            <T variant="small" secondary>
              로그인 기능 연결 전이라 이 휴대폰에만 저장돼요.
            </T>
            {list.length > 0 && (
              <Row style={styles.sorts}>
                {SORTS.map((s) => (
                  <Chip key={s.key} label={s.label} selected={sort === s.key} onPress={() => setSort(s.key)} />
                ))}
              </Row>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { paddingHorizontal: Gutter, paddingTop: Spacing.three, paddingBottom: Spacing.five, gap: Spacing.two },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  sorts: { marginTop: Spacing.two },
});
