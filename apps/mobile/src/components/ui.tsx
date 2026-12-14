// 여러 화면에서 쓰는 기본 부품: 글자, 아이콘, 칩, 배지, 버튼, 카드, 구역, 스켈레톤, 눌림 효과
// 색·크기는 모두 constants/theme.ts 의 규칙을 따른다. 아이콘은 Ionicons 한 세트만 쓴다.

import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Motion, Radius, Spacing, Type, cardShadow, fontFor, useColors, useIsDark } from '@/constants/theme';

type Variant = keyof typeof Type;

/**
 * 휴대폰 설정의 글자 크기를 따르되, 가장 큰 설정(최대 3배 이상)에서 화면이 깨지지 않게 상한을 둔다.
 * 큰 제목은 이미 크므로 덜 키운다. 입력칸도 같은 값을 쓴다 (form.tsx, 검색창).
 */
export const MAX_FONT_SCALE = 1.6;
const VARIANT_MAX_SCALE: Partial<Record<Variant, number>> = { display: 1.25, title: 1.3, heading: 1.4 };

export function T({
  variant = 'body',
  secondary,
  color,
  style,
  ...rest
}: TextProps & { variant?: Variant; secondary?: boolean; color?: string }) {
  const c = useColors();
  const flat = StyleSheet.flatten([
    Type[variant] as TextStyle,
    { color: color ?? (secondary ? c.textSecondary : c.text) },
    style,
  ]);
  return (
    <Text
      maxFontSizeMultiplier={VARIANT_MAX_SCALE[variant] ?? MAX_FONT_SCALE}
      {...rest}
      // 굵기는 글꼴 파일로 고른다 (theme.ts 의 fontFor)
      style={[flat, { fontFamily: fontFor(flat?.fontWeight), fontWeight: 'normal' }]}
    />
  );
}

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** 아이콘 (Ionicons). 꾸밈용이라 화면 읽기에서는 건너뛴다 — 뜻은 옆 글자나 버튼 이름으로 전한다 */
export function Icon({ name, size = 18, color }: { name: IconName; size?: number; color?: string }) {
  const c = useColors();
  return (
    <Ionicons
      name={name}
      size={size}
      color={color ?? c.text}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}

export function Chip({
  label,
  selected,
  onPress,
  color,
  icon,
  accessibilityLabel,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** 카테고리 색 등: 글자 앞에 작은 점으로 표시 */
  color?: string;
  icon?: IconName;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const fg = selected ? c.background : c.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.chip,
        selected
          ? { backgroundColor: c.text, borderColor: c.text }
          : { backgroundColor: c.surface, borderColor: c.border },
        pressed && styles.pressed,
      ]}>
      {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
      {icon ? <Icon name={icon} size={14} color={fg} /> : null}
      <T variant="small" color={fg} style={selected ? styles.semibold : styles.medium}>
        {label}
      </T>
    </Pressable>
  );
}

type BadgeTone = 'tint' | 'neutral' | 'success' | 'warning' | 'danger' | 'star' | 'scrim';

/** 작은 알약 모양 표시 (가격·영업 상태·인기 등) */
export function Badge({
  label,
  icon,
  tone = 'neutral',
  style,
}: {
  label: string;
  icon?: IconName;
  tone?: BadgeTone;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const map: Record<BadgeTone, { bg: string; fg: string }> = {
    tint: { bg: c.tintSoft, fg: c.tint },
    neutral: { bg: c.backgroundElement, fg: c.textSecondary },
    success: { bg: c.successSoft, fg: c.success },
    warning: { bg: c.backgroundElement, fg: c.warning },
    danger: { bg: c.backgroundElement, fg: c.danger },
    star: { bg: c.tintSoft, fg: c.text },
    scrim: { bg: c.scrim, fg: '#FFFFFF' },
  };
  const { bg, fg } = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]}>
      {icon ? <Icon name={icon} size={12} color={tone === 'star' ? c.star : fg} /> : null}
      <T variant="caption" color={fg} style={styles.bold}>
        {label}
      </T>
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  style,
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost';
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const c = useColors();
  const bg = kind === 'primary' ? c.tint : kind === 'secondary' ? c.backgroundElement : 'transparent';
  const fg = kind === 'primary' ? c.tintText : kind === 'ghost' ? c.tint : c.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.45 : 1 },
        pressed && styles.pressed,
        style,
      ]}>
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <T variant="bodyBold" color={fg}>
        {label}
      </T>
    </Pressable>
  );
}

/** 동그란 아이콘 버튼 (찜·닫기 등). 사진 위에는 kind="surface" */
export function IconButton({
  icon,
  label,
  onPress,
  color,
  kind = 'plain',
  size = 40,
}: {
  icon: IconName;
  /** 화면 읽기용 이름 (예: 찜하기) */
  label: string;
  onPress: () => void;
  color?: string;
  kind?: 'plain' | 'surface' | 'soft';
  size?: number;
}) {
  const c = useColors();
  const dark = useIsDark();
  const bg = kind === 'surface' ? c.surface : kind === 'soft' ? c.backgroundElement : 'transparent';
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.iconButton,
        { width: size, height: size, backgroundColor: bg },
        kind === 'surface' && cardShadow(dark),
        pressed && styles.pressed,
      ]}>
      <Icon name={icon} size={Math.round(size * 0.5)} color={color ?? c.text} />
    </Pressable>
  );
}

/** 흰 바탕 둥근 카드 */
export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const dark = useIsDark();
  const base = [
    styles.card,
    { backgroundColor: c.surface, borderColor: dark ? c.border : 'transparent' },
    cardShadow(dark),
  ];
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [base, pressed && styles.cardPressed, style]}>
      {children}
    </Pressable>
  );
}

/** 제목이 있는 구역 (필터 화면). 상자 없이 위쪽 구분선으로 나눈다 */
export function Section({
  title,
  icon,
  right,
  children,
  first,
}: {
  title: string;
  icon?: IconName;
  right?: ReactNode;
  children: ReactNode;
  /** 화면 맨 위 구역이면 위쪽 구분선을 그리지 않는다 */
  first?: boolean;
}) {
  const c = useColors();
  return (
    <View style={[styles.section, { borderTopColor: c.border }, first && { borderTopWidth: 0 }]}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitle}>
          {icon ? <Icon name={icon} size={19} color={c.text} /> : null}
          <T variant="subheading">{title}</T>
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

/** 빈 화면 안내 (찜 없음 등) */
export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  const c = useColors();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: c.tintSoft }]}>
        <Icon name={icon} size={30} color={c.tint} />
      </View>
      <T variant="heading" style={styles.center}>
        {title}
      </T>
      {message ? (
        <T secondary style={styles.center}>
          {message}
        </T>
      ) : null}
      {action}
    </View>
  );
}

const NATIVE_DRIVER = Platform.OS !== 'web';

/** 누르면 살짝 작아졌다 돌아오는 버튼 바탕 (카드·타일). 손끝에 반응하는 느낌을 준다 */
export function PressableScale({
  children,
  onPress,
  style,
  containerStyle,
  accessibilityLabel,
  accessibilityRole = 'button',
  scaleTo = 0.97,
}: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  /** 바깥 Pressable 크기(퍼센트 너비 등)를 정할 때 */
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityRole?: 'button' | 'link';
  scaleTo?: number;
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const to = (v: number) =>
    Animated.spring(scale, { toValue: v, useNativeDriver: NATIVE_DRIVER, speed: 40, bounciness: 4 }).start();
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => to(scaleTo)}
      onPressOut={() => to(1)}
      style={containerStyle}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}>
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** 불러오는 동안 보여 주는 회색 상자. 천천히 밝아졌다 어두워진다 */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const [pulse] = useState(() => new Animated.Value(0.55));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(pulse, { toValue: 0.55, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ backgroundColor: c.skeleton, borderRadius: Radius.small, opacity: pulse }, style]}
    />
  );
}

/** 처음 나타날 때 아래에서 살짝 떠오르며 보이게 한다 */
export function FadeIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: Motion.slow,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [v, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/** 목록 구역 제목 + 오른쪽 "전체 보기" */
export function SectionHeader({
  title,
  subtitle,
  action,
  onAction,
  style,
}: {
  title: string;
  subtitle?: string;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  return (
    <View style={[styles.sectionHead, style]}>
      <View style={styles.flex}>
        <T variant="heading">{title}</T>
        {subtitle ? (
          <T variant="small" secondary>
            {subtitle}
          </T>
        ) : null}
      </View>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button" style={styles.sectionAction}>
          <T variant="small" color={c.textSecondary} style={styles.semibold}>
            {action}
          </T>
          <Icon name="chevron-forward" size={14} color={c.textSecondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  flex: { flex: 1 },
  semibold: { fontWeight: '600' },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.three },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingBottom: 2 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    paddingHorizontal: Spacing.three + 2,
    height: 36,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  dot: { width: 8, height: 8, borderRadius: Radius.pill },
  bold: { fontWeight: '700' },
  medium: { fontWeight: '500' },
  pressed: { opacity: 0.6, transform: [{ scale: 0.98 }] },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 3,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  button: {
    minHeight: 52,
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.five,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButton: { borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: Radius.large, borderWidth: StyleSheet.hairlineWidth },
  cardPressed: { opacity: 0.92, transform: [{ scale: 0.985 }] },
  section: {
    marginHorizontal: 20,
    paddingVertical: Spacing.five,
    gap: Spacing.three + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  empty: { alignItems: 'center', paddingHorizontal: Spacing.six, paddingVertical: Spacing.seven, gap: Spacing.three },
  emptyIcon: { width: 72, height: 72, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
