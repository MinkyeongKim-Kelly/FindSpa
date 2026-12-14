// 하단 탭 4개: 홈, 검색, 찜, 내 정보 (기능정의서 3장)

import { NativeTabs } from 'expo-router/native-tabs';

import { useColors } from '@/constants/theme';

export default function TabLayout() {
  const c = useColors();
  return (
    <NativeTabs
      backgroundColor={c.surface}
      tintColor={c.tint}
      iconColor={{ default: c.textSecondary, selected: c.tint }}
      indicatorColor={c.tintSoft}
      labelStyle={{ default: { color: c.textSecondary }, selected: { color: c.tint, fontWeight: '700' } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>홈</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="search">
        <NativeTabs.Trigger.Label>검색</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="saved">
        <NativeTabs.Trigger.Label>찜</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'heart', selected: 'heart.fill' }} md="favorite" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="my">
        <NativeTabs.Trigger.Label>내 정보</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md="person" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
