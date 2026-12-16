import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface ScorePoint {
  score: number;
  total: number;
}

const PLOT_HEIGHT = 120;
const MAX_BAR_WIDTH = 28;

/**
 * Bar chart of scores over attempts (one series, so no legend).
 * Tap a bar to select it; the selected and the latest bar get a value label.
 */
export function ScoreChart({
  points,
  selected,
  onSelect,
}: {
  points: ScorePoint[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const colors = useTheme();
  const last = points.length - 1;
  const summary = points
    .map((p, i) => `attempt ${i + 1}: ${p.score} of ${p.total}`)
    .join(', ');

  return (
    <View accessibilityLabel={`Your scores. ${summary}`}>
      <View style={[styles.plot, { height: PLOT_HEIGHT }]}>
        {/* Recessive gridlines at 50% and 100%. */}
        {[1, 0.5].map((level) => (
          <View
            key={level}
            pointerEvents="none"
            style={[styles.gridline, { bottom: level * PLOT_HEIGHT, borderColor: colors.border }]}>
            <Text style={[styles.gridLabel, { color: colors.textSecondary }]}>{level * 100}%</Text>
          </View>
        ))}
        <View style={styles.bars}>
          {points.map((p, i) => {
            const ratio = p.total === 0 ? 0 : p.score / p.total;
            const showLabel = i === selected || i === last;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`Attempt ${i + 1}: ${p.score} of ${p.total}`}
                accessibilityState={{ selected: i === selected }}
                onPress={() => onSelect(i)}
                style={styles.column}>
                {showLabel && (
                  <Text style={[styles.value, { color: colors.text }]}>
                    {p.score}/{p.total}
                  </Text>
                )}
                <View
                  style={[
                    styles.bar,
                    {
                      // A zero score still shows a sliver so the attempt is visible.
                      height: Math.max(3, ratio * (PLOT_HEIGHT - 18)),
                      backgroundColor: colors.chart,
                      opacity: i === selected ? 1 : 0.55,
                    },
                  ]}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={[styles.baseline, { backgroundColor: colors.textSecondary }]} />
      <View style={styles.axis}>
        {points.map((_, i) => (
          <Text key={i} style={[styles.axisLabel, { color: colors.textSecondary }]}>
            {i + 1}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { position: 'relative', paddingLeft: 36 },
  gridline: { position: 'absolute', left: 0, right: 0, borderTopWidth: StyleSheet.hairlineWidth },
  gridLabel: { position: 'absolute', left: 0, top: -8, fontSize: 11, backgroundColor: 'transparent' },
  bars: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  column: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  value: { fontSize: 12, fontWeight: '600', marginBottom: Spacing.xs, fontVariant: ['tabular-nums'] },
  bar: { width: '100%', maxWidth: MAX_BAR_WIDTH, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  baseline: { height: 1, marginLeft: 36 },
  axis: { flexDirection: 'row', gap: 2, paddingLeft: 36, marginTop: Spacing.xs },
  axisLabel: { flex: 1, textAlign: 'center', fontSize: 11 },
});
