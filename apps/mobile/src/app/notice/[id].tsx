// 공지사항 본문

import { formatDateTime } from '@fandspa/shared';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Badge, Card, EmptyState, T } from '@/components/ui';
import { Spacing, useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

export default function NoticeScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const notice = useAppStore().notices.find((n) => n.id === id);

  if (!notice) {
    return <EmptyState icon="document-outline" title="공지를 찾을 수 없어요" message="내려간 공지일 수 있어요." />;
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <Card style={styles.card}>
        <Badge icon="megaphone-outline" label="공지" tone="tint" />
        <T variant="title">{notice.title}</T>
        <T variant="caption" secondary>
          {formatDateTime(notice.publishedAt ?? notice.createdAt).slice(0, 10)}
        </T>
        <View style={[styles.line, { backgroundColor: c.border }]} />
        <T selectable style={styles.text}>
          {notice.body}
        </T>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: Spacing.four },
  card: { gap: Spacing.two, padding: Spacing.four },
  line: { height: StyleSheet.hairlineWidth, marginVertical: Spacing.two },
  text: { lineHeight: 24 },
});
