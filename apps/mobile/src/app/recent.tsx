// 최근 본 시설 — 기능정의서 F-15 (이 휴대폰에 저장)

import type { Facility } from '@fandspa/shared';
import { Stack } from 'expo-router';
import { Pressable } from 'react-native';

import { FacilityList } from '@/components/facility-list';
import { T } from '@/components/ui';
import { useAppStore } from '@/store/app-store';

export default function RecentScreen() {
  const { recentViews, getFacility, clearRecentViews } = useAppStore();
  const list = recentViews.map(getFacility).filter((f): f is Facility => !!f);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () =>
            list.length > 0 ? (
              <Pressable onPress={clearRecentViews} accessibilityRole="button" hitSlop={8}>
                <T variant="small" secondary>
                  전체 삭제
                </T>
              </Pressable>
            ) : null,
        }}
      />
      <FacilityList data={list} emptyTitle="최근 본 시설이 없어요" />
    </>
  );
}
