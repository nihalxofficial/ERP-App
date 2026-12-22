import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Check,
  DatabaseBackup,
  LogOut,
  Pencil,
  ShieldCheck,
  Store,
  UserRound,
} from "lucide-react-native";
import { colors, labelize, radii, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth, useStore } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/format";
import type { AppUser } from "@/lib/types";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  Dialog,
  Field,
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
  const [localProfile, setLocalProfile] = useState<Partial<AppUser>>({});
  const [editOpen, setEditOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    department: "",
    designation: "",
  });

  if (!user) return null;
  const displayUser: AppUser = { ...user, ...localProfile };

  const openEdit = () => {
    setForm({
      name: displayUser.name || "",
      phone: displayUser.phone || "",
      department: displayUser.department || "",
      designation: displayUser.designation || "",
    });
    setEditOpen(true);
  };

  const saveProfile = async () => {
    if (form.name.trim().length < 2) {
      showToast("Name must be at least 2 characters.", "error");
      return;
    }
    setSaving(true);
    try {
      const updated = await apiRequest<Partial<AppUser>>("/users/me", {
        method: "PATCH",
        body: {
          name: form.name.trim(),
          phone: form.phone.trim() || undefined,
          department: form.department.trim() || undefined,
          designation: form.designation.trim() || undefined,
        },
      });
      setLocalProfile((current) => ({ ...current, ...updated, ...form }));
      setEditOpen(false);
      showToast("Profile updated.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not update profile."), "error");
    } finally {
      setSaving(false);
    }
  };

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
        <SectionTitle
          title="Account"
          subtitle="Email, role and employee code are managed by an admin"
          icon={UserRound}
          tone="primary"
          action={<Button label="Edit" size="sm" variant="secondary" icon={Pencil} onPress={openEdit} />}
        />
        <InfoRow label="Name" value={displayUser.name || "—"} />
        <InfoRow label="Email" value={displayUser.email || "—"} />
        <View style={styles.badgeRow}>
          <Badge label={labelize(displayUser.role)} tone={displayUser.role === "admin" ? "primary" : "info"} />
          <Badge label={labelize(displayUser.status)} tone={displayUser.status === "active" ? "success" : "danger"} />
        </View>
        {displayUser.phone ? <InfoRow label="Phone" value={displayUser.phone} mono /> : null}
        {displayUser.department ? <InfoRow label="Department" value={displayUser.department} /> : null}
        {displayUser.designation ? <InfoRow label="Designation" value={displayUser.designation} /> : null}
        {displayUser.employeeCode ? (
          <InfoRow label="Employee code" value={displayUser.employeeCode} mono />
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

      <Dialog
        visible={editOpen}
        title="Edit information"
        description="Update your profile details. Name is required."
        onClose={() => setEditOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setEditOpen(false)} disabled={saving} />
            <Button label="Save information" onPress={() => void saveProfile()} loading={saving} disabled={saving} />
          </>
        }
      >
        <Field label="Name" value={form.name} onChangeText={(value) => setForm((c) => ({ ...c, name: value }))} />
        <Field label="Phone" value={form.phone} onChangeText={(value) => setForm((c) => ({ ...c, phone: value }))} keyboardType="phone-pad" />
        <Field label="Department" value={form.department} onChangeText={(value) => setForm((c) => ({ ...c, department: value }))} />
        <Field label="Designation" value={form.designation} onChangeText={(value) => setForm((c) => ({ ...c, designation: value }))} />
      </Dialog>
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
