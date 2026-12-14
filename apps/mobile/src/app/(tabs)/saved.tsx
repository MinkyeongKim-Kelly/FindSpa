// 찜 목록 — 기능정의서 F-14
// 로그인 연결 전에는 이 휴대폰에만 저장한다. 로그인 후 서버와 동기화 (PLAN.md D 단계).

import { sortFacilities, type Facility } from '@fandspa/shared';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FacilityList } from '@/components/facility-list';
import { Chip, Row, T } from '@/components/ui';
import { Spacing, useColors } from '@/constants/theme';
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
        emptyTitle="찜한 시설이 없어요"
        header={
          <View style={styles.header}>
            <T variant="title">찜</T>
            <T variant="small" secondary>
              로그인 기능 연결 전이라 이 휴대폰에만 저장돼요.
            </T>
            {list.length > 0 && (
              <Row>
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
  header: { padding: Spacing.four, gap: Spacing.two },
});
