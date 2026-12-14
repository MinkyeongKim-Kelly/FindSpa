// Fand Spa 디자인 규칙 (색·글꼴·글자·여백·모서리·그림자·움직임). 모든 화면은 여기 값만 쓴다.
// 방향: 사진이 주인공인 깨끗한 흰 바탕 + 따뜻한 테라코타 포인트 하나. 회색은 따뜻한 쪽으로 살짝 기울였다.
// 글자색과 바탕의 명암비는 WCAG AA(본문 4.5:1) 이상으로 맞췄다 (포인트색 #C94520 은 흰 바탕에서 4.8:1).
// 관리자 웹도 같은 색을 쓴다 (apps/admin/src/app/globals.css 의 :root 변수).

import { Platform, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';

export const Colors = {
  light: {
    /** 화면 바탕 */
    background: '#FFFFFF',
    /** 카드·시트 바탕 */
    surface: '#FFFFFF',
    /** 구역을 나누는 옅은 바탕 (홈 아래쪽, 입력칸, 선택 안 된 칩) */
    backgroundElement: '#F6F4F2',
    backgroundSelected: '#ECE8E4',
    border: '#ECE8E4',
    text: '#1B1714',
    textSecondary: '#6F6660',
    /** 포인트 색 (버튼·선택·가격) */
    tint: '#C94520',
    tintText: '#FFFFFF',
    /** 포인트 색의 옅은 바탕 (배지·선택된 메뉴) */
    tintSoft: '#FCEDE6',
    danger: '#D33A2C',
    success: '#16834F',
    successSoft: '#E5F4EC',
    warning: '#A86509',
    /** 별·인기 */
    star: '#F2A91E',
    /** 사진 위에 얹는 어두운 배지 바탕 */
    scrim: 'rgba(17, 12, 9, 0.55)',
    /** 스켈레톤(불러오는 중 회색 상자) */
    skeleton: '#EFECE9',
  },
  dark: {
    background: '#121010',
    surface: '#1C1917',
    backgroundElement: '#24201D',
    backgroundSelected: '#332D29',
    border: '#2E2926',
    text: '#F6F2EE',
    textSecondary: '#B3AAA3',
    tint: '#FF8A5C',
    tintText: '#1A1410',
    tintSoft: '#3A2419',
    danger: '#FF7A6B',
    success: '#5FCB8C',
    successSoft: '#17321F',
    warning: '#F2B05A',
    star: '#F4B650',
    scrim: 'rgba(0, 0, 0, 0.55)',
    skeleton: '#2A2522',
  },
} as const;

export type Palette = { [K in keyof typeof Colors.light]: string };

export function useColors(): Palette {
  return Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}

/**
 * 글꼴: Pretendard (SIL OFL 1.1, github.com/orioncactus/pretendard).
 * 굵기마다 파일이 따로 있으므로 굵기 → 글꼴 이름으로 바꿔 쓴다 (안드로이드는 fontWeight 만으로 굵기를 못 고름).
 * 불러오기는 app/_layout.tsx 의 useFonts.
 */
export const FontFiles = {
  'Pretendard-Regular': require('pretendard/dist/public/static/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('pretendard/dist/public/static/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('pretendard/dist/public/static/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('pretendard/dist/public/static/Pretendard-Bold.otf'),
  'Pretendard-ExtraBold': require('pretendard/dist/public/static/Pretendard-ExtraBold.otf'),
};

const WEIGHT_FONT: Record<string, keyof typeof FontFiles> = {
  '100': 'Pretendard-Regular',
  '200': 'Pretendard-Regular',
  '300': 'Pretendard-Regular',
  '400': 'Pretendard-Regular',
  normal: 'Pretendard-Regular',
  '500': 'Pretendard-Medium',
  '600': 'Pretendard-SemiBold',
  '700': 'Pretendard-Bold',
  bold: 'Pretendard-Bold',
  '800': 'Pretendard-ExtraBold',
  '900': 'Pretendard-ExtraBold',
};

/** 굵기 값 → Pretendard 글꼴 이름 */
export function fontFor(weight: TextStyle['fontWeight'] | undefined): string {
  return WEIGHT_FONT[String(weight ?? '400')] ?? 'Pretendard-Regular';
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

/** 화면 좌우 기본 여백 */
export const Gutter = 20;

export const Radius = {
  small: 8,
  medium: 12,
  large: 16,
  xlarge: 24,
  pill: 999,
} as const;

/** 글자 크기 단계. Pretendard 는 자간을 조금 좁혀야 한글 제목이 단단해 보인다 */
export const Type = {
  display: { fontSize: 28, lineHeight: 36, fontWeight: '800', letterSpacing: -0.8 },
  title: { fontSize: 22, lineHeight: 30, fontWeight: '700', letterSpacing: -0.5 },
  heading: { fontSize: 19, lineHeight: 26, fontWeight: '700', letterSpacing: -0.4 },
  subheading: { fontSize: 16, lineHeight: 22, fontWeight: '700', letterSpacing: -0.3 },
  body: { fontSize: 15, lineHeight: 22, letterSpacing: -0.2 },
  bodyBold: { fontSize: 15, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2 },
  small: { fontSize: 13, lineHeight: 18, letterSpacing: -0.1 },
  caption: { fontSize: 12, lineHeight: 16 },
} as const;

/** 움직임 시간 (ms). 짧고 일정하게 */
export const Motion = {
  fast: 150,
  normal: 250,
  slow: 400,
} as const;

/** 카드 그림자. 어두운 화면에서는 그림자가 안 보이므로 테두리로 구분한다 */
export function cardShadow(dark: boolean, strength: 'soft' | 'float' = 'soft'): ViewStyle {
  if (dark) return {};
  const float = strength === 'float';
  return Platform.select<ViewStyle>({
    web: {
      boxShadow: float ? '0 6px 24px rgba(20, 12, 8, 0.16)' : '0 2px 12px rgba(20, 12, 8, 0.07)',
    } as ViewStyle,
    android: { elevation: float ? 6 : 2 },
    default: {
      shadowColor: '#140C08',
      shadowOpacity: float ? 0.16 : 0.07,
      shadowRadius: float ? 20 : 10,
      shadowOffset: { width: 0, height: float ? 6 : 2 },
    },
  });
}
