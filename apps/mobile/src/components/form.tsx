// 입력 칸 (제보·문의 작성)

import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Radius, Spacing, useColors } from '@/constants/theme';

import { MAX_FONT_SCALE, T } from './ui';

export function Field({
  label,
  value,
  onChangeText,
  max,
  multiline,
  ...rest
}: TextInputProps & { label: string; value: string; onChangeText: (v: string) => void; max: number }) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <T variant="bodyBold">{label}</T>
        <T variant="caption" secondary>
          {value.length}/{max}
        </T>
      </View>
      <TextInput
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        value={value}
        onChangeText={onChangeText}
        maxLength={max}
        multiline={multiline}
        accessibilityLabel={label}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        placeholderTextColor={c.textSecondary}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          multiline && styles.multiline,
          { color: c.text, backgroundColor: c.surface, borderColor: focused ? c.tint : c.border },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.two },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  input: {
    minHeight: 48,
    borderRadius: Radius.medium,
    borderWidth: 1.5,
    outlineWidth: 0,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 15,
    fontFamily: 'Pretendard-Regular',
  },
  multiline: { minHeight: 140 },
});
