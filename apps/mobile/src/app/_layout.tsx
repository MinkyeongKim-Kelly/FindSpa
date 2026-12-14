import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { AppStoreProvider, useAppStore } from '@/store/app-store';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { ready } = useAppStore();

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="facility/[id]" options={{ title: '' }} />
      <Stack.Screen name="gallery/[id]" options={{ title: '사진' }} />
      <Stack.Screen name="filter" options={{ title: '필터', presentation: 'modal' }} />
      <Stack.Screen name="recent" options={{ title: '최근 본 시설' }} />
      <Stack.Screen name="notices" options={{ title: '공지사항' }} />
      <Stack.Screen name="notice/[id]" options={{ title: '공지사항' }} />
      <Stack.Screen name="report/[id]" options={{ title: '정보 수정 제안' }} />
      <Stack.Screen name="my-reports" options={{ title: '내가 보낸 정보 수정 제안' }} />
      <Stack.Screen name="inquiries" options={{ title: '1:1 문의' }} />
      <Stack.Screen name="inquiry-new" options={{ title: '문의하기' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AppStoreProvider>
        <RootStack />
      </AppStoreProvider>
    </ThemeProvider>
  );
}
