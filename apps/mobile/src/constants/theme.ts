// Fand Spa 디자인 규칙 (색·글자·여백·모서리·그림자). 모든 화면은 여기 값만 쓴다.
// 분위기: 찜질방·스파의 따뜻한 온기 — 아이보리 바탕, 테라코타(구운 흙) 포인트, 따뜻한 먹색 글자.
// 글자색과 바탕의 명암비는 WCAG AA(본문 4.5:1) 이상으로 맞췄다.
// 관리자 웹도 같은 색을 쓴다 (apps/admin/src/app/globals.css 의 :root 변수).

import { Platform, useColorScheme, type ViewStyle } from 'react-native';

export const Colors = {
  light: {
    /** 화면 바탕 (따뜻한 아이보리) */
    background: '#FBF7F2',
    /** 카드·시트 바탕 */
    surface: '#FFFFFF',
    /** 입력칸·선택 안 된 칩 등 살짝 들어간 바탕 */
    backgroundElement: '#F3ECE4',
    backgroundSelected: '#EADFD3',
    border: '#ECE2D8',
    text: '#2A211C',
    textSecondary: '#76675C',
    /** 포인트 색 (버튼·선택·링크) */
    tint: '#AE4A23',
    tintText: '#FFFFFF',
    /** 포인트 색의 옅은 바탕 (배지·선택된 메뉴) */
    tintSoft: '#FBE8DD',
    danger: '#C8372D',
    success: '#2B8150',
    warning: '#A86509',
    /** 인기·별점 배지 */
    star: '#E39B2D',
    /** 사진 위에 얹는 어두운 배지 바탕 */
    scrim: 'rgba(28, 20, 16, 0.62)',
  },
  dark: {
    background: '#16120F',
    surface: '#211B17',
    backgroundElement: '#2A231E',
    backgroundSelected: '#3A3029',
    border: '#362D27',
    text: '#F5EEE8',
    textSecondary: '#B9AA9E',
    tint: '#F08A5D',
    tintText: '#1A1410',
    tintSoft: '#3A2519',
    danger: '#FF7A6B',
    success: '#5FCB8C',
    warning: '#F2B05A',
    star: '#F4B650',
    scrim: 'rgba(0, 0, 0, 0.6)',
  },
} as const;

export type Palette = { [K in keyof typeof Colors.light]: string };

export function useColors(): Palette {
  return Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}

/** 4의 배수 여백 */
export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 12,
  four: 16,
  five: 24,
  six: 32,
  seven: 48,
} as const;

export const Radius = {
  small: 8,
  medium: 12,
  large: 18,
  xlarge: 24,
  pill: 999,
} as const;

/**
 * 글자 크기 단계. 한글은 자간을 살짝 좁히면 제목이 단단해 보인다.
 * 글꼴은 기기 기본 글꼴(iOS: Apple SD 산돌고딕 Neo, Android: 본고딕 계열)을 쓴다 — 앱 용량이 늘지 않고 가장 잘 읽힘.
 */
export const Type = {
  display: { fontSize: 26, lineHeight: 34, fontWeight: '800', letterSpacing: -0.6 },
  title: { fontSize: 22, lineHeight: 30, fontWeight: '700', letterSpacing: -0.4 },
  heading: { fontSize: 18, lineHeight: 26, fontWeight: '700', letterSpacing: -0.3 },
  body: { fontSize: 15, lineHeight: 22 },
  bodyBold: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  small: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
} as const;

/** 카드 그림자. 어두운 화면에서는 그림자가 안 보이므로 테두리로 구분한다 */
export function cardShadow(dark: boolean): ViewStyle {
  if (dark) return {};
  return Platform.select<ViewStyle>({
    web: { boxShadow: '0 4px 16px rgba(60, 35, 20, 0.08)' } as ViewStyle,
    android: { elevation: 2 },
    default: {
      shadowColor: '#3C2314',
      shadowOpacity: 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
    },
  });
}
