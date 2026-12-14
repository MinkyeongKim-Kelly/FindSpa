import type { OpenStatus } from '@fandspa/shared';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing, useColors } from '@/constants/theme';

import { T } from './ui';

export function OpenBadge({ status, showDetail = true }: { status: OpenStatus; showDetail?: boolean }) {
  const c = useColors();
  const color =
    status.state === 'open'
      ? c.success
      : status.state === 'entry_closed'
        ? c.warning
        : c.textSecondary;

  return (
    <View style={styles.wrap}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <T variant="small" color={color} style={styles.label}>
        {status.label}
      </T>
      {showDetail && status.detail ? (
        <T variant="small" secondary>
          · {status.detail}
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: Radius.pill },
  label: { fontWeight: '700' },
});
