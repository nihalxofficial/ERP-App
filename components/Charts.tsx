import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors, spacing, typography } from "@/constants/theme";

export interface ChartSeries {
  name: string;
  color: string;
  values: number[];
}

export function GroupedBarChart({
  labels,
  series,
  height = 130,
  formatValue,
}: {
  labels: string[];
  series: ChartSeries[];
  height?: number;
  formatValue?: (value: number) => string;
}) {
  const count = labels.length;
  if (count === 0 || series.length === 0) return null;
  const max = Math.max(
    1,
    ...series.flatMap((entry) => entry.values.map((value) => Number(value) || 0)),
  );
  const chartHeight = height - 24;
  const barWidth = Math.max(4, Math.min(14, Math.floor(180 / Math.max(count, 1) / series.length) - 2));
  const labelIndexes = new Set(
    count <= 4
      ? labels.map((_, index) => index)
      : [0, Math.floor((count - 1) / 2), count - 1],
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.legendRow}>
        {series.map((entry) => (
          <View key={entry.name} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: entry.color }]} />
            <Text style={styles.legendText}>{entry.name}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.chartArea, { height }]}>
        {[0.25, 0.5, 0.75, 1].map((fraction) => (
          <View
            key={fraction}
            style={[styles.gridLine, { bottom: 24 + fraction * chartHeight }]}
          />
        ))}
        <View style={styles.barsRow}>
          {labels.map((label, index) => (
            <View key={`${label}-${index}`} style={styles.barGroup}>
              {series.map((entry) => {
                const value = Number(entry.values[index]) || 0;
                const barHeight = value <= 0 ? 2 : Math.max(4, Math.round((value / max) * chartHeight));
                return (
                  <View
                    key={`${entry.name}-${index}`}
                    style={[
                      styles.bar,
                      {
                        height: barHeight,
                        width: barWidth,
                        backgroundColor: value <= 0 ? colors.borderSoft : entry.color,
                      },
                    ]}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>
      <View style={styles.labelsRow}>
        {labels.map((label, index) =>
          labelIndexes.has(index) ? (
            <Text key={`${label}-label-${index}`} style={styles.axisLabel} numberOfLines={1}>
              {label}
            </Text>
          ) : (
            <View key={`${label}-spacer-${index}`} style={styles.axisSpacer} />
          ),
        )}
      </View>
      {formatValue ? (
        <Text style={styles.peakText}>Peak {formatValue(max)}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  legendRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  chartArea: { position: "relative", justifyContent: "flex-end" },
  gridLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.borderSoft,
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: "100%",
    paddingBottom: 24,
    paddingHorizontal: 2,
  },
  barGroup: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 2,
    height: "100%",
  },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  labelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: -18,
  },
  axisLabel: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 9.5,
    fontFamily: typography.mono,
    textAlign: "center",
  },
  axisSpacer: { flex: 1 },
  peakText: {
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: typography.mono,
    textAlign: "right",
  },
});
