import React from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, spacing, typography } from "@/constants/theme";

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
    flexBasis: 150,
    minWidth: 140,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: spacing.lg,
    gap: 4,
  },
  label: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: typography.body,
  },
  value: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "600",
    fontFamily: typography.medium,
    fontVariant: ["tabular-nums"],
  },
  note: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: typography.body,
  },
});
