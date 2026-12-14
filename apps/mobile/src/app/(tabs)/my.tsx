// 내 정보 — 기능정의서 3장: 프로필·로그인, 최근 본 시설, 정보 수정 제안, 공지·문의, 설정

import Constants from 'expo-constants';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { T } from '@/components/ui';
import { Spacing, useColors } from '@/constants/theme';
import { comingSoon, openPosting } from '@/lib/actions';
import { DATA_MODE } from '@/data/source';
import { useAppStore } from '@/store/app-store';

function MenuItem({ label, value, onPress }: { label: string; value?: string; onPress?: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      style={({ pressed }) => [styles.item, { borderBottomColor: c.border }, pressed && styles.pressed]}>
      <T>{label}</T>
      <T secondary>{value ?? (onPress ? '›' : '')}</T>
    </Pressable>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.group, { borderTopColor: c.backgroundElement }]}>
      <T variant="small" secondary style={styles.groupTitle}>
        {title}
      </T>
      {children}
    </View>
  );
}

export default function MyScreen() {
  const c = useColors();
  const { recentViews, favorites, locationStatus, usingDeviceLocation, refreshLocation, newNoticeCount } = useAppStore();

  const locationText =
    locationStatus === 'granted'
      ? usingDeviceLocation
        ? '사용 중'
        : '허용됨'
      : locationStatus === 'denied'
        ? '꺼짐 (서울 시청 기준)'
        : '확인 전';

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: c.background }]} edges={['top']}>
      <ScrollView>
        <View style={styles.profile}>
          <T variant="title">내 정보</T>
          <T secondary>로그인하면 찜을 다른 기기에서도 볼 수 있어요.</T>
          <Pressable
            onPress={() => comingSoon('로그인')}
            accessibilityRole="button"
            style={[styles.login, { backgroundColor: c.tint }]}>
            <T variant="bodyBold" color={c.tintText}>
              로그인 / 회원가입
            </T>
          </Pressable>
        </View>

        <Group title="내 활동">
          <MenuItem label="최근 본 시설" value={`${recentViews.length}곳 ›`} onPress={() => router.push('/recent')} />
          <MenuItem label="찜" value={`${favorites.length}곳 ›`} onPress={() => router.navigate('/saved')} />
          <MenuItem label="내가 쓴 리뷰" value="2차 예정" />
        </Group>

        <Group title="고객 지원">
          <MenuItem label="정보 수정 제안" onPress={() => openPosting('정보 수정 제안', '/my-reports')} />
          <MenuItem
            label="공지사항"
            value={newNoticeCount > 0 ? `새 공지 ${newNoticeCount} ›` : undefined}
            onPress={() => router.push('/notices')}
          />
          <MenuItem label="1:1 문의" onPress={() => openPosting('1:1 문의', '/inquiries')} />
        </Group>

        <Group title="설정">
          <MenuItem
            label="위치 권한"
            value={locationText}
            onPress={() => (locationStatus === 'denied' ? Linking.openSettings() : refreshLocation())}
          />
          <MenuItem label="알림 설정" value="2차 예정" />
          <MenuItem label="데이터" value={DATA_MODE === 'sample' ? '샘플 데이터' : '서버'} />
          <MenuItem label="앱 버전" value={Constants.expoConfig?.version ?? '-'} />
        </Group>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  profile: { padding: Spacing.four, gap: Spacing.three },
  login: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  group: { borderTopWidth: 8, paddingTop: Spacing.three },
  groupTitle: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.one },
  item: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: Spacing.four,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.6 },
});
