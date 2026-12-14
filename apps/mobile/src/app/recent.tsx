// 최근 본 시설 — 기능정의서 F-15 (이 휴대폰에 저장)

import type { Facility } from '@fandspa/shared';
import { router, Stack } from 'expo-router';
import { Pressable } from 'react-native';

import { FacilityList } from '@/components/facility-list';
import { Button, EmptyState, T } from '@/components/ui';
import { useColors } from '@/constants/theme';
import { useAppStore } from '@/store/app-store';

export default function RecentScreen() {
  const c = useColors();
  const { recentViews, getFacility, clearRecentViews } = useAppStore();
  const list = recentViews.map(getFacility).filter((f): f is Facility => !!f);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () =>
            list.length > 0 ? (
              <Pressable onPress={clearRecentViews} accessibilityRole="button" hitSlop={8}>
                <T variant="small" color={c.tint} style={{ fontWeight: '700' }}>
                  전체 삭제
                </T>
              </Pressable>
            ) : null,
        }}
      />
      <FacilityList
        data={list}
        empty={
          <EmptyState
            icon="time-outline"
            title="최근 본 시설이 없어요"
            message="시설을 열어 보면 여기에 차례로 남아요."
            action={<Button label="시설 둘러보기" icon="compass-outline" onPress={() => router.navigate('/')} />}
          />
        }
      />
    </>
  );
}
