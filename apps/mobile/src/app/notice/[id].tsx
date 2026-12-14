// 공지사항 본문

import { formatDateTime } from '@fandspa/shared';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { Spacing, useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

export default function NoticeScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const notice = useAppStore().notices.find((n) => n.id === id);

  if (!notice) {
    return (
      <View style={styles.empty}>
        <T variant="heading">공지를 찾을 수 없어요</T>
        <T secondary>내려간 공지일 수 있어요.</T>
      </View>
    );
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <T variant="title">{notice.title}</T>
      <T variant="small" secondary>
        {formatDateTime(notice.publishedAt ?? notice.createdAt).slice(0, 10)}
      </T>
      <View style={[styles.line, { backgroundColor: c.border }]} />
      <T selectable>{notice.body}</T>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: Spacing.four, gap: Spacing.two },
  line: { height: StyleSheet.hairlineWidth, marginVertical: Spacing.two },
  empty: { alignItems: 'center', padding: Spacing.six, gap: Spacing.two },
});
