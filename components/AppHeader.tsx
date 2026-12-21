import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronDown, Store, UserRound } from "lucide-react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";
import { useStore } from "@/lib/app-context";
import { NotificationsBell } from "./NotificationsBell";
import { IconButton } from "./ui";

export function AppHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  const router = useRouter();
  const { selectedStore } = useStore();

  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={styles.actions}>
          <NotificationsBell />
          <IconButton
            icon={UserRound}
            accessibilityLabel="Profile"
            onPress={() => router.push("/profile")}
          />
        </View>
      </View>

      {selectedStore ? (
        <Pressable
          onPress={() => router.push("/store-select")}
          accessibilityRole="button"
          accessibilityLabel={`Current store ${selectedStore.name}. Change store`}
          style={({ pressed }) => [
            styles.storeChip,
            pressed && { backgroundColor: colors.surfacePressed },
          ]}
        >
          <Store size={14} color={colors.textSecondary} strokeWidth={1.5} />
          <Text style={styles.storeName} numberOfLines={1}>
            {selectedStore.name}
          </Text>
          <ChevronDown size={14} color={colors.textMuted} strokeWidth={1.5} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  titleWrap: { flex: 1, minWidth: 0 },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
    fontFamily: typography.body,
  },
  actions: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  storeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    maxWidth: "100%",
  },
  storeName: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "500",
    fontFamily: typography.medium,
    maxWidth: 220,
  },
});
