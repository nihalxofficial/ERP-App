import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Check, LogOut, Store } from "lucide-react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";
import { useAuth, useStore } from "@/lib/app-context";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from "@/components/ui";

export default function StoreSelectScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { stores, selectedStoreId, loading, error, selectStore, refreshStores } =
    useStore();
  const [selectingId, setSelectingId] = useState<number | null>(null);

  const handleSelect = async (id: number) => {
    setSelectingId(id);
    try {
      await selectStore(id);
      router.replace("/(tabs)");
    } finally {
      setSelectingId(null);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  return (
    <Screen>
      <View style={styles.top}>
        <View style={styles.flex}>
          <Text style={styles.title}>Select store</Text>
          <Text style={styles.subtitle}>
            {user ? `${user.name} · ${user.role}` : ""}
          </Text>
        </View>
        <Button
          label="Sign out"
          variant="secondary"
          size="sm"
          icon={LogOut}
          onPress={handleSignOut}
        />
      </View>

      {loading && stores.length === 0 ? <LoadingState label="Loading stores…" /> : null}
      {!loading && error ? (
        <ErrorState message={error} onRetry={() => void refreshStores()} />
      ) : null}

      {!loading && !error && stores.length === 0 ? (
        <Card>
          <EmptyState
            title="No store access"
            description="Your account is not assigned to any WooCommerce store yet. Ask an administrator to grant store access."
            action={
              <Button label="Sign out" variant="secondary" onPress={handleSignOut} />
            }
          />
        </Card>
      ) : null}

      {stores.length > 0 ? (
        <View style={styles.list}>
          {stores.map((store) => {
            const selected = selectedStoreId === store.id;
            return (
              <Pressable
                key={store.id}
                onPress={() => void handleSelect(store.id)}
                disabled={selectingId !== null}
                accessibilityRole="button"
                accessibilityState={{ selected, busy: selectingId === store.id }}
                style={({ pressed }) => [
                  styles.row,
                  selected && styles.rowSelected,
                  pressed && { backgroundColor: colors.surfacePressed },
                ]}
              >
                <View style={styles.iconWrap}>
                  <Store size={18} color={colors.textSecondary} strokeWidth={1.5} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={1}>
                    {store.name}
                  </Text>
                  <Text style={styles.domain} numberOfLines={1}>
                    {store.domain}
                  </Text>
                </View>
                {selected ? <Check size={18} color={colors.primary} strokeWidth={1.5} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Text style={styles.hint}>
        Only stores assigned to your account are listed. You can change the store
        later from the header.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  flex: { flex: 1 },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
    fontFamily: typography.body,
  },
  list: { gap: spacing.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  rowSelected: { borderColor: "#c7d2fe", backgroundColor: colors.primarySoft },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  domain: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
    fontFamily: typography.mono,
  },
  hint: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    fontFamily: typography.body,
  },
});
