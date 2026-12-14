import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { Colors, FontFiles } from '@/constants/theme';
import { AppStoreProvider, useAppStore } from '@/store/app-store';

/** 화면 위 제목줄·바탕을 앱 색 규칙에 맞춘다 */
function navTheme(dark: boolean): Theme {
  const base = dark ? DarkTheme : DefaultTheme;
  const c = Colors[dark ? 'dark' : 'light'];
  const font = (fontFamily: string) => ({ fontFamily, fontWeight: 'normal' as const });
  return {
    ...base,
    fonts: {
      regular: font('Pretendard-Regular'),
      medium: font('Pretendard-Medium'),
      bold: font('Pretendard-Bold'),
      heavy: font('Pretendard-ExtraBold'),
    },
    colors: {
      ...base.colors,
      primary: c.tint,
      background: c.background,
      card: c.surface,
      text: c.text,
      border: c.border,
      notification: c.tint,
    },
  };
}

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { ready } = useAppStore();
  // 글꼴을 못 불러와도(오류) 기기 기본 글꼴로 계속 쓴다
  const [fontsLoaded, fontError] = useFonts(FontFiles);
  const fontsDone = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready && fontsDone) SplashScreen.hideAsync();
  }, [ready, fontsDone]);

  if (!ready || !fontsDone) return null;

  return (
    <Stack
      screenOptions={{
        headerBackButtonDisplayMode: 'minimal',
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: 'Pretendard-Bold', fontSize: 17 },
        animation: 'slide_from_right',
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="facility/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="gallery/[id]" options={{ title: '사진', animation: 'fade' }} />
      <Stack.Screen name="filter" options={{ title: '필터', presentation: 'modal', animation: 'slide_from_bottom' }} />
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
    <ThemeProvider value={navTheme(colorScheme === 'dark')}>
      <AppStoreProvider>
        <RootStack />
      </AppStoreProvider>
    </ThemeProvider>
  );
}
