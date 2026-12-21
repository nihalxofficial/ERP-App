import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Check,
  DatabaseBackup,
  LogOut,
  ShieldCheck,
  Store,
  UserRound,
} from "lucide-react-native";
import { colors, labelize, radii, spacing, typography } from "@/constants/theme";
import { useAuth, useStore } from "@/lib/app-context";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  InfoRow,
  Screen,
  SectionTitle,
} from "@/components/ui";

export default function ProfileScreen() {
  const router = useRouter();
  const { user, can, permissions, signOut } = useAuth();
  const { stores, selectedStoreId, selectStore } = useStore();
  const [busyStoreId, setBusyStoreId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!user) return null;

  const grantedPermissions = Object.entries(permissions)
    .filter(([, value]) => value)
    .map(([key]) => key);

  const handleSelectStore = async (id: number) => {
    setBusyStoreId(id);
    try {
      await selectStore(id);
      setMessage("Active store updated.");
    } finally {
      setBusyStoreId(null);
    }
  };

  const handleLogout = async () => {
    await signOut();
    router.replace("/login");
  };

  const canBackup = user.role === "admin" && can("backup.manage");

  return (
    <Screen>
      <BackHeader title="Profile" subtitle="Account, stores and access" onBack={() => router.back()} />

      {message ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{message}</Text>
        </View>
      ) : null}

      <Card style={styles.card}>
        <SectionTitle title="Account" icon={UserRound} tone="primary" />
        <InfoRow label="Name" value={user.name || "—"} />
        <InfoRow label="Email" value={user.email || "—"} />
        <View style={styles.badgeRow}>
          <Badge label={labelize(user.role)} tone={user.role === "admin" ? "primary" : "info"} />
          <Badge label={labelize(user.status)} tone={user.status === "active" ? "success" : "danger"} />
        </View>
        {user.phone ? <InfoRow label="Phone" value={user.phone} mono /> : null}
        {user.department ? <InfoRow label="Department" value={user.department} /> : null}
        {user.designation ? <InfoRow label="Designation" value={user.designation} /> : null}
        {user.employeeCode ? (
          <InfoRow label="Employee code" value={user.employeeCode} mono />
        ) : null}
      </Card>

      <Card style={styles.card}>
        <SectionTitle
          title="Stores"
          subtitle="Only assigned stores are listed"
          icon={Store}
          tone="courier"
        />
        {stores.length === 0 ? (
          <Text style={styles.muted}>No store access.</Text>
        ) : (
          stores.map((store) => {
            const selected = store.id === selectedStoreId;
            return (
              <Pressable
                key={store.id}
                onPress={() => void handleSelectStore(store.id)}
                disabled={busyStoreId !== null}
                accessibilityRole="button"
                accessibilityState={{ selected, busy: busyStoreId === store.id }}
                style={({ pressed }) => [
                  styles.storeRow,
                  selected && styles.storeRowActive,
                  pressed && { backgroundColor: colors.surfacePressed },
                ]}
              >
                <View style={styles.storeIcon}>
                  <Store size={16} color={colors.textSecondary} strokeWidth={1.5} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.storeName} numberOfLines={1}>
                    {store.name}
                  </Text>
                  <Text style={styles.storeDomain} numberOfLines={1}>
                    {store.domain}
                  </Text>
                </View>
                {selected ? <Check size={18} color={colors.primary} strokeWidth={1.5} /> : null}
              </Pressable>
            );
          })
        )}
      </Card>

      {canBackup ? (
        <Card style={styles.card}>
          <SectionTitle title="Administration" icon={DatabaseBackup} tone="violet" />
          <Pressable
            onPress={() => router.push("/backup")}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.linkRow,
              pressed && { backgroundColor: colors.surfacePressed },
            ]}
          >
            <View style={styles.storeIcon}>
              <DatabaseBackup size={16} color={colors.textSecondary} strokeWidth={1.5} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.storeName}>Backup and restore</Text>
              <Text style={styles.storeDomain}>Encrypted snapshots, download and restore</Text>
            </View>
          </Pressable>
        </Card>
      ) : null}

      <Card style={styles.card}>
        <SectionTitle
          title="Permissions"
          subtitle={`${grantedPermissions.length} granted`}
          icon={ShieldCheck}
          tone="success"
        />
        <View style={styles.permissionWrap}>
          {grantedPermissions.length === 0 ? (
            <Text style={styles.muted}>No permissions granted.</Text>
          ) : (
            grantedPermissions.map((key) => (
              <Badge key={key} label={key} tone="neutral" />
            ))
          )}
        </View>
      </Card>

      <Button
        label="Sign out"
        variant="secondary"
        icon={LogOut}
        onPress={() => void handleLogout()}
        fullWidth
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { gap: spacing.md },
  badgeRow: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  muted: { color: colors.textMuted, fontSize: 12, fontFamily: typography.body },
  storeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  storeRowActive: { borderColor: "#c7d2fe", backgroundColor: colors.primarySoft },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  storeIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  storeName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  storeDomain: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
    fontFamily: typography.mono,
  },
  permissionWrap: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  successBox: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 12,
    padding: spacing.md,
  },
  successText: { color: colors.success, fontSize: 12, fontFamily: typography.body },
});
