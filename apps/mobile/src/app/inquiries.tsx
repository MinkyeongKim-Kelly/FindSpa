// 1:1 문의 목록 — 기능정의서 F-18

import { formatDateTime, type Inquiry } from '@fandspa/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { Radius, Spacing, useColors } from '@/constants/theme';
import { loadMyInquiries } from '@/data/user-posts';

export default function InquiriesScreen() {
  const c = useColors();
  const [list, setList] = useState<Inquiry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 문의를 쓰고 돌아오면 목록을 다시 읽는다
  useFocusEffect(
    useCallback(() => {
      loadMyInquiries()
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
      keyExtractor={(q) => q.id}
      contentInsetAdjustmentBehavior="automatic"
      ListHeaderComponent={
        <View style={styles.header}>
          <Button label="문의하기" onPress={() => router.push('/inquiry-new')} />
          {error && <T color={c.danger}>{error}</T>}
        </View>
      }
      renderItem={({ item }) => (
        <View style={[styles.item, { borderBottomColor: c.border }]}>
          <View style={styles.row}>
            <T variant="bodyBold" style={styles.flex}>
              {item.title}
            </T>
            <T variant="small" color={item.answer ? c.success : c.warning}>
              {item.answer ? '답변 완료' : '답변 대기'}
            </T>
          </View>
          <T secondary>{item.body}</T>
          {item.answer && (
            <View style={[styles.answer, { backgroundColor: c.backgroundElement }]}>
              <T variant="small" secondary>
                답변 · {formatDateTime(item.answeredAt)}
              </T>
              <T>{item.answer}</T>
            </View>
          )}
          <T variant="caption" secondary>
            {formatDateTime(item.createdAt)}
          </T>
        </View>
      )}
      ListEmptyComponent={
        list ? (
          <View style={styles.empty}>
            <T variant="heading">문의한 내역이 없어요</T>
            <T secondary>궁금한 점이나 불편한 점을 알려 주세요.</T>
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { padding: Spacing.four },
  item: { paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, gap: Spacing.one, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', gap: Spacing.two },
  answer: { borderRadius: Radius.medium, padding: Spacing.three, gap: Spacing.one, marginTop: Spacing.one },
  empty: { alignItems: 'center', padding: Spacing.six, gap: Spacing.two },
});
