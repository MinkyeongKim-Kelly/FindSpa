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
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      loadMyReports()
        .then((l) => {
          setList(l);
          setError(null);
        })
        .catch(() => setError('목록을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.'));
    }, []),
  );

  return (
    <FlatList
      data={list ?? []}
      keyExtractor={(r) => r.id}
      contentInsetAdjustmentBehavior="automatic"
      ListHeaderComponent={
        <View style={styles.hint}>
          <T secondary>시설 화면 아래의 &quot;정보 수정 제안하기&quot;에서 보낼 수 있어요.</T>
          {error && <T color={c.danger}>{error}</T>}
        </View>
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
  hint: { padding: Spacing.four, gap: Spacing.two },
  item: { paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, gap: Spacing.one, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
  empty: { alignItems: 'center', padding: Spacing.six },
});
