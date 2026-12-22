import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react-native";
import { colors, radii, shadows, spacing, toneStyles, typography } from "@/constants/theme";
import { dismissToast, subscribeToasts, type ToastItem, type ToastTone } from "@/lib/toast";

const toneMap: Record<ToastTone, { bg: string; border: string; color: string; Icon: typeof Info }> = {
  success: {
    bg: "#f0fdf4",
    border: toneStyles.success.border,
    color: toneStyles.success.fg,
    Icon: CheckCircle2,
  },
  error: {
    bg: "#fff1f2",
    border: toneStyles.danger.border,
    color: toneStyles.danger.fg,
    Icon: AlertCircle,
  },
  warning: {
    bg: "#fffbeb",
    border: toneStyles.warning.border,
    color: toneStyles.warning.fg,
    Icon: TriangleAlert,
  },
  info: {
    bg: "#f0f9ff",
    border: toneStyles.info.border,
    color: toneStyles.info.fg,
    Icon: Info,
  },
};

export function ToastHost() {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => subscribeToasts(setItems), []);

  if (items.length === 0) return null;

  return (
    <View pointerEvents="box-none" style={styles.host}>
      {items.map((item) => {
        const tone = toneMap[item.tone];
        const Icon = tone.Icon;
        return (
          <View
            key={item.id}
            accessibilityRole="alert"
            style={[styles.toast, { backgroundColor: tone.bg, borderColor: tone.border }]}
          >
            <Icon size={17} color={tone.color} strokeWidth={1.5} />
            <Text style={[styles.message, { color: tone.color }]}>{item.message}</Text>
            <Pressable
              onPress={() => dismissToast(item.id)}
              accessibilityRole="button"
              accessibilityLabel="Dismiss notification"
              style={styles.close}
            >
              <X size={14} color={tone.color} strokeWidth={1.5} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    bottom: 92,
    gap: spacing.sm,
    zIndex: 999,
    elevation: 12,
  },
  toast: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    ...shadows.soft,
  },
  message: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.medium,
    fontWeight: "500",
  },
  close: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
