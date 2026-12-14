// 하단 탭 4개: 홈, 검색, 찜, 내 정보 (기능정의서 3장)
// 아이콘은 앱 전체와 같은 Ionicons 한 세트로 통일하려고, 휴대폰·웹 모두 같은 탭 막대를 직접 그린다.

import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/constants/theme';

const TABS = [
  { name: 'index', title: '홈', icon: 'home', iconOff: 'home-outline' },
  { name: 'search', title: '검색', icon: 'search', iconOff: 'search-outline' },
  { name: 'saved', title: '찜', icon: 'heart', iconOff: 'heart-outline' },
  { name: 'my', title: '내 정보', icon: 'person', iconOff: 'person-outline' },
] as const;

export default function TabLayout() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, Platform.OS === 'web' ? 8 : 6);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.text,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.border,
          height: 56 + bottom,
          paddingTop: 6,
          paddingBottom: bottom,
        },
        tabBarLabelStyle: { fontSize: 11, fontFamily: 'Pretendard-SemiBold', marginTop: 2 },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? t.icon : t.iconOff} color={focused ? c.tint : (color as string)} size={23} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
