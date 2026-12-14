// 1:1 문의 목록 — 기능정의서 F-18

import { formatDateTime, type Inquiry } from '@fandspa/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { Badge, Button, Card, EmptyState, Icon, T } from '@/components/ui';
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
      contentContainerStyle={styles.content}
      ListHeaderComponent={
        <View style={styles.header}>
          <Button label="문의하기" icon="create-outline" onPress={() => router.push('/inquiry-new')} />
          {error && <T color={c.danger}>{error}</T>}
        </View>
      }
      renderItem={({ item }) => (
        <Card style={styles.item}>
          <View style={styles.row}>
            <T variant="bodyBold" style={styles.flex}>
              {item.title}
            </T>
            <Badge
              label={item.answer ? '답변 완료' : '답변 대기'}
              tone={item.answer ? 'success' : 'warning'}
              icon={item.answer ? 'checkmark-circle' : 'hourglass-outline'}
            />
          </View>
          <T secondary>{item.body}</T>
          <T variant="caption" secondary>
            {formatDateTime(item.createdAt)}
          </T>
          {item.answer && (
            <View style={[styles.answer, { backgroundColor: c.tintSoft }]}>
              <View style={styles.answerHead}>
                <Icon name="chatbubble-ellipses-outline" size={14} color={c.tint} />
                <T variant="caption" color={c.tint} style={styles.bold}>
                  답변 · {formatDateTime(item.answeredAt)}
                </T>
              </View>
              <T>{item.answer}</T>
            </View>
          )}
        </Card>
      )}
      ListEmptyComponent={
        list ? (
          <EmptyState icon="chatbubbles-outline" title="문의한 내역이 없어요" message="궁금한 점이나 불편한 점을 알려 주세요." />
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.four, gap: Spacing.three },
  header: { gap: Spacing.two },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  item: { padding: Spacing.four, gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  answer: { borderRadius: Radius.medium, padding: Spacing.three, gap: Spacing.one },
  answerHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
});
