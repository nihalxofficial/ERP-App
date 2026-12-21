import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, radii, shadows, spacing, typography } from "@/constants/theme";

export function StatTile({
  label,
  value,
  note,
  style,
}: {
  label: string;
  value: string;
  note?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.tile, style]}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {note ? (
        <Text style={styles.note} numberOfLines={2}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: 148,
    minWidth: 138,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.72)",
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 5,
    ...shadows.card,
  },
  label: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.05,
    textTransform: "uppercase",
    fontFamily: typography.bold,
  },
  value: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.4,
    fontFamily: typography.bold,
    fontVariant: ["tabular-nums"],
  },
  note: {
    color: colors.textMuted,
    fontSize: 10.5,
    lineHeight: 15,
    fontFamily: typography.body,
  },
});
