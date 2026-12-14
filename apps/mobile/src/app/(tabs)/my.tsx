// 내 정보 — 기능정의서 3장: 프로필·로그인, 최근 본 시설, 정보 수정 제안, 공지·문의, 설정

import Constants from 'expo-constants';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge, Button, Card, Icon, T, type IconName } from '@/components/ui';
import { Radius, Spacing, useColors } from '@/constants/theme';
import { comingSoon, openPosting } from '@/lib/actions';
import { DATA_MODE } from '@/data/source';
import { useAppStore } from '@/store/app-store';

function MenuItem({
  icon,
  label,
  value,
  badge,
  onPress,
  last,
}: {
  icon: IconName;
  label: string;
  value?: string;
  badge?: ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={[label, value].filter(Boolean).join(', ')}
      style={({ pressed }) => [
        styles.item,
        !last && { borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.itemIcon, { backgroundColor: c.tintSoft }]}>
        <Icon name={icon} size={18} color={c.tint} />
      </View>
      <T style={styles.flex}>{label}</T>
      {badge ? <View style={styles.center}>{badge}</View> : null}
      {value ? (
        <T variant="small" secondary>
          {value}
        </T>
      ) : null}
      {onPress ? <Icon name="chevron-forward" size={16} color={c.textSecondary} /> : null}
    </Pressable>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      <T variant="small" secondary style={styles.groupTitle}>
        {title}
      </T>
      <Card style={styles.groupCard}>{children}</Card>
    </View>
  );
}

function Stat({ value, label, onPress }: { value: number; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${value}`}
      style={({ pressed }) => [styles.stat, pressed && styles.pressed]}>
      <T variant="title" color={c.tint}>
        {value}
      </T>
      <T variant="small" secondary>
        {label}
      </T>
    </Pressable>
  );
}

export default function MyScreen() {
  const c = useColors();
  const { recentViews, favorites, locationStatus, usingDeviceLocation, refreshLocation, newNoticeCount } =
    useAppStore();

  const locationText =
    locationStatus === 'granted'
      ? usingDeviceLocation
        ? '사용 중'
        : '허용됨'
      : locationStatus === 'denied'
        ? '꺼짐'
        : '확인 전';

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: c.background }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <T variant="display" style={styles.pageTitle}>
          내 정보
        </T>

        <Card style={styles.profile}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: c.tintSoft }]}>
              <Icon name="person" size={28} color={c.tint} />
            </View>
            <View style={styles.flex}>
              <T variant="heading">로그인하고 더 편하게</T>
              <T variant="small" secondary>
                찜한 시설을 다른 기기에서도 볼 수 있어요
              </T>
            </View>
          </View>
          <Button label="로그인 / 회원가입" icon="log-in-outline" onPress={() => comingSoon('로그인')} />
          <View style={[styles.stats, { borderTopColor: c.border }]}>
            <Stat value={recentViews.length} label="최근 본 시설" onPress={() => router.push('/recent')} />
            <View style={[styles.statDivider, { backgroundColor: c.border }]} />
            <Stat value={favorites.length} label="찜" onPress={() => router.navigate('/saved')} />
          </View>
        </Card>

        <Group title="내 활동">
          <MenuItem icon="time-outline" label="최근 본 시설" onPress={() => router.push('/recent')} />
          <MenuItem icon="heart-outline" label="찜한 시설" onPress={() => router.navigate('/saved')} />
          <MenuItem icon="star-outline" label="내가 쓴 리뷰" badge={<Badge label="준비 중" />} last />
        </Group>

        <Group title="고객 지원">
          <MenuItem
            icon="megaphone-outline"
            label="공지사항"
            badge={newNoticeCount > 0 ? <Badge label={`새 공지 ${newNoticeCount}`} tone="tint" /> : undefined}
            onPress={() => router.push('/notices')}
          />
          <MenuItem
            icon="create-outline"
            label="정보 수정 제안"
            onPress={() => openPosting('정보 수정 제안', '/my-reports')}
          />
          <MenuItem
            icon="chatbubble-ellipses-outline"
            label="1:1 문의"
            onPress={() => openPosting('1:1 문의', '/inquiries')}
            last
          />
        </Group>

        <Group title="설정">
          <MenuItem
            icon="navigate-outline"
            label="위치 권한"
            value={locationText}
            onPress={() => (locationStatus === 'denied' ? Linking.openSettings() : refreshLocation())}
          />
          <MenuItem icon="notifications-outline" label="알림 설정" badge={<Badge label="준비 중" />} />
          <MenuItem icon="server-outline" label="데이터" value={DATA_MODE === 'sample' ? '샘플 데이터' : '서버'} />
          <MenuItem
            icon="information-circle-outline"
            label="앱 버전"
            value={Constants.expoConfig?.version ?? '-'}
            last
          />
        </Group>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { alignSelf: 'center' },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  content: { paddingBottom: Spacing.six },
  pageTitle: { paddingHorizontal: Spacing.four, paddingTop: Spacing.three, paddingBottom: Spacing.three },
  profile: { marginHorizontal: Spacing.four, padding: Spacing.four, gap: Spacing.four },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  avatar: { width: 56, height: 56, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.three },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statDivider: { width: StyleSheet.hairlineWidth },
  group: { marginTop: Spacing.five, paddingHorizontal: Spacing.four },
  groupTitle: { paddingHorizontal: Spacing.one, paddingBottom: Spacing.two, fontWeight: '600' },
  groupCard: { paddingHorizontal: Spacing.four },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, minHeight: 56 },
  itemIcon: { width: 34, height: 34, borderRadius: Radius.small + 2, alignItems: 'center', justifyContent: 'center' },
});
