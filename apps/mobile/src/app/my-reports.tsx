// 내가 보낸 정보 수정 제안

import { formatDateTime, REPORT_STATUS_LABEL, type Report } from '@fandspa/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Badge, Card, EmptyState, Icon, T } from '@/components/ui';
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
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.hint}>
          <View style={styles.hintRow}>
            <Icon name="information-circle-outline" size={16} color={c.textSecondary} />
            <T variant="small" secondary style={styles.flex}>
              시설 화면 아래의 &quot;정보 수정 제안하기&quot;에서 보낼 수 있어요.
            </T>
          </View>
          {error && <T color={c.danger}>{error}</T>}
        </View>
      }
      renderItem={({ item }) => (
        <Card style={styles.item}>
          <View style={styles.row}>
            <Badge label={item.field} tone="tint" />
            <Badge
              label={REPORT_STATUS_LABEL[item.status]}
              tone={item.status === 'pending' ? 'warning' : 'success'}
              icon={item.status === 'pending' ? 'hourglass-outline' : 'checkmark-circle'}
            />
          </View>
          <T variant="bodyBold">{item.facilityName}</T>
          <T>{item.content}</T>
          <T variant="caption" secondary>
            {formatDateTime(item.createdAt)}
          </T>
        </Card>
      )}
      ListEmptyComponent={
        list ? (
          <EmptyState icon="create-outline" title="보낸 제안이 없어요" message="틀린 정보를 보면 알려 주세요. 확인 후 고칠게요." />
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.four, gap: Spacing.three },
  hint: { gap: Spacing.two },
  hintRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  flex: { flex: 1 },
  item: { padding: Spacing.four, gap: Spacing.two },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.two },
});
