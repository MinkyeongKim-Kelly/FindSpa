// 내가 보낸 정보 수정 제안

import { formatDateTime, REPORT_STATUS_LABEL, type Report } from '@fandspa/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { Spacing, useColors } from '@/constants/theme';
import { loadMyReports } from '@/data/user-posts';

export default function MyReportsScreen() {
  const c = useColors();
  const [list, setList] = useState<Report[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadMyReports().then(setList);
    }, []),
  );

  return (
    <FlatList
      data={list ?? []}
      keyExtractor={(r) => r.id}
      contentInsetAdjustmentBehavior="automatic"
      ListHeaderComponent={
        <T secondary style={styles.hint}>
          시설 화면 아래의 &quot;정보 수정 제안하기&quot;에서 보낼 수 있어요.
        </T>
      }
      renderItem={({ item }) => (
        <View style={[styles.item, { borderBottomColor: c.border }]}>
          <View style={styles.row}>
            <T variant="bodyBold">
              [{item.field}] {item.facilityName}
            </T>
            <T variant="small" color={item.status === 'pending' ? c.warning : c.success}>
              {REPORT_STATUS_LABEL[item.status]}
            </T>
          </View>
          <T>{item.content}</T>
          <T variant="caption" secondary>
            {formatDateTime(item.createdAt)}
          </T>
        </View>
      )}
      ListEmptyComponent={
        list ? (
          <View style={styles.empty}>
            <T variant="heading">보낸 제안이 없어요</T>
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  hint: { padding: Spacing.four },
  item: { paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, gap: Spacing.one, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  empty: { alignItems: 'center', padding: Spacing.six },
});
