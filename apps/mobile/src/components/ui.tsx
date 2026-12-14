// 여러 화면에서 쓰는 기본 부품: 글자, 칩, 버튼, 구역 제목

import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { Radius, Spacing, useColors } from '@/constants/theme';

type Variant = 'title' | 'heading' | 'body' | 'bodyBold' | 'small' | 'caption';

/**
 * 휴대폰 설정의 글자 크기를 따르되, 가장 큰 설정(최대 3배 이상)에서 화면이 깨지지 않게 상한을 둔다.
 * 큰 제목은 이미 크므로 덜 키운다. 입력칸도 같은 값을 쓴다 (form.tsx, 검색창).
 */
export const MAX_FONT_SCALE = 1.6;
const VARIANT_MAX_SCALE: Partial<Record<Variant, number>> = { title: 1.3, heading: 1.4 };

const VARIANT_STYLE: Record<Variant, TextStyle> = {
  title: { fontSize: 22, fontWeight: '700', lineHeight: 30 },
  heading: { fontSize: 17, fontWeight: '700', lineHeight: 24 },
  body: { fontSize: 15, lineHeight: 22 },
  bodyBold: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  small: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
};

export function T({
  variant = 'body',
  secondary,
  color,
  style,
  ...rest
}: TextProps & { variant?: Variant; secondary?: boolean; color?: string }) {
  const c = useColors();
  return (
    <Text
      maxFontSizeMultiplier={VARIANT_MAX_SCALE[variant] ?? MAX_FONT_SCALE}
      {...rest}
      style={[
        VARIANT_STYLE[variant],
        { color: color ?? (secondary ? c.textSecondary : c.text) },
        style,
      ]}
    />
  );
}

export function Chip({
  label,
  selected,
  onPress,
  color,
  accessibilityLabel,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** 선택 시 배경색 (카테고리 색 등) */
  color?: string;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  const bg = selected ? (color ?? c.tint) : c.backgroundElement;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: bg, borderColor: selected ? bg : c.border },
        pressed && styles.pressed,
      ]}>
      <T variant="small" color={selected ? '#FFFFFF' : c.text} style={selected && styles.bold}>
        {label}
      </T>
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  style,
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary';
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}) {
  const c = useColors();
  const primary = kind === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: primary ? c.tint : c.backgroundElement,
          opacity: disabled ? 0.5 : 1,
        },
        pressed && styles.pressed,
        style,
      ]}>
      <T variant="bodyBold" color={primary ? c.tintText : c.text}>
        {label}
      </T>
    </Pressable>
  );
}

export function Section({
  title,
  right,
  children,
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  const c = useColors();
  return (
    <View style={[styles.section, { borderTopColor: c.backgroundElement }]}>
      <View style={styles.sectionHeader}>
        <T variant="heading">{title}</T>
        {right}
      </View>
      {children}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bold: { fontWeight: '700' },
  pressed: { opacity: 0.6 },
  button: {
    minHeight: 48,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.four,
    gap: Spacing.three,
    borderTopWidth: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
