// 웹 미리보기용 하단 탭. 휴대폰은 _layout.tsx 의 기본(네이티브) 탭을 쓰고,
// 웹에서는 네이티브 탭이 화면 위쪽에 떠서 내용을 가리므로 휴대폰과 같은 모양의 하단 탭을 따로 그린다.

import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';

import { useColors } from '@/constants/theme';

const TABS = [
  { name: 'index', title: '홈', icon: 'home', iconOff: 'home-outline' },
  { name: 'search', title: '검색', icon: 'search', iconOff: 'search-outline' },
  { name: 'saved', title: '찜', icon: 'heart', iconOff: 'heart-outline' },
  { name: 'my', title: '내 정보', icon: 'person', iconOff: 'person-outline' },
] as const;

export default function WebTabLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.tint,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, height: 64, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600', paddingBottom: 6 },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, focused, size }) => (
              <Ionicons name={focused ? t.icon : t.iconOff} color={color as string} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
