// 공지사항 목록 — 기능정의서 F-18

import { formatDateTime } from '@fandspa/shared';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { Spacing, useColors } from '@/constants/theme';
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
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => router.push({ pathname: '/notice/[id]', params: { id: item.id } })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.item, { borderBottomColor: c.border }, pressed && styles.pressed]}>
          <T variant="bodyBold">{item.title}</T>
          <T variant="small" secondary>
            {formatDateTime(item.publishedAt ?? item.createdAt).slice(0, 10)}
          </T>
        </Pressable>
      )}
      ListEmptyComponent={
        <View style={styles.empty}>
          <T variant="heading">공지사항이 없어요</T>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  item: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    gap: Spacing.one,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.6 },
  empty: { alignItems: 'center', padding: Spacing.six },
});
