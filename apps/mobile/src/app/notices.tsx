// 공지사항 목록 — 기능정의서 F-18

import { formatDateTime } from '@fandspa/shared';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { Card, EmptyState, Icon, T } from '@/components/ui';
import { Radius, Spacing, useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

export default function NoticesScreen() {
  const c = useColors();
  const { notices, markNoticesSeen, reloadNotices } = useAppStore();
  const [refreshing, setRefreshing] = useState(false);

  // 목록을 열면 새 공지 표시(내 정보 탭의 숫자)를 지운다
  useEffect(() => {
    markNoticesSeen();
  }, [markNoticesSeen]);

  async function refresh() {
    setRefreshing(true);
    await reloadNotices();
    setRefreshing(false);
  }

  return (
    <FlatList
      data={notices}
      keyExtractor={(n) => n.id}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.tint} />}
      renderItem={({ item }) => (
        <Card
          onPress={() => router.push({ pathname: '/notice/[id]', params: { id: item.id } })}
          accessibilityLabel={item.title}
          style={styles.item}>
          <View style={[styles.icon, { backgroundColor: c.tintSoft }]}>
            <Icon name="megaphone-outline" size={18} color={c.tint} />
          </View>
          <View style={styles.flex}>
            <T variant="bodyBold" numberOfLines={2}>
              {item.title}
            </T>
            <T variant="caption" secondary>
              {formatDateTime(item.publishedAt ?? item.createdAt).slice(0, 10)}
            </T>
          </View>
          <Icon name="chevron-forward" size={16} color={c.textSecondary} />
        </Card>
      )}
      ListEmptyComponent={<EmptyState icon="megaphone-outline" title="공지사항이 없어요" message="새 소식이 생기면 여기에 알려 드릴게요." />}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: Spacing.four, gap: Spacing.three },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three },
  icon: { width: 38, height: 38, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
});
