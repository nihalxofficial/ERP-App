import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Check, ShieldCheck } from "lucide-react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/format";
import type { PermissionsAdminResponse, PermissionUserRow } from "@/lib/types";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";

export default function PermissionsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [data, setData] = useState<PermissionsAdminResponse | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, boolean>>({});
  const [storeIds, setStoreIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!isAdmin) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await apiRequest<PermissionsAdminResponse>("/permissions/users");
        setData(result);
        const users = result?.users || [];
        setSelectedUserId((current) => {
          const target = current && users.some((u) => u.id === current)
            ? current
            : users.find((u) => u.role !== "admin")?.id || users[0]?.id || null;
          return target;
        });
      } catch (err) {
        setError(getErrorMessage(err, "Could not load permissions."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAdmin],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  const selectedUser = useMemo<PermissionUserRow | null>(
    () => data?.users.find((u) => u.id === selectedUserId) || null,
    [data, selectedUserId],
  );

  useEffect(() => {
    if (!selectedUser || !data) return;
    const nextValues: Record<string, boolean> = {};
    for (const definition of data.permissions) {
      nextValues[definition.key] = selectedUser.role === "admin"
        ? true
        : Boolean(selectedUser.values?.[definition.key]);
    }
    setValues(nextValues);
    setStoreIds(selectedUser.storeIds || []);
  }, [data, selectedUser]);

  if (!isAdmin) {
    return (
      <Screen>
        <BackHeader title="Permissions" onBack={() => router.back()} />
        <Card><EmptyState title="Admin only" description="Permission management is available to administrators." /></Card>
      </Screen>
    );
  }

  const locked = selectedUser?.role === "admin";

  const togglePermission = (key: string) => {
    if (locked) return;
    setValues((current) => ({ ...current, [key]: !current[key] }));
  };

  const toggleStore = (id: number) => {
    if (locked) return;
    setStoreIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  };

  const save = async () => {
    if (!selectedUser || !data) return;
    setSaving(true);
    try {
      const payloadValues: Record<string, boolean> = {};
      for (const definition of data.permissions) {
        payloadValues[definition.key] = Boolean(values[definition.key]);
      }
      await apiRequest(`/permissions/users/${selectedUser.id}`, {
        method: "PUT",
        body: { values: payloadValues, storeIds },
      });
      showToast("Permissions saved.", "success");
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not save permissions."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title="Permissions"
        subtitle="Per-user permissions and store access"
        onBack={() => router.back()}
      />
      {loading && !data ? <LoadingState label="Loading permissions…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {data ? (
        <>
          <SectionTitle title="User" subtitle="Select a team member" icon={ShieldCheck} tone="primary" />
          <ChipRow>
            {(data.users || []).map((row) => (
              <Chip
                key={row.id}
                label={`${row.name}${row.role === "admin" ? " (admin)" : ""}`}
                active={row.id === selectedUserId}
                onPress={() => setSelectedUserId(row.id)}
              />
            ))}
          </ChipRow>

          {selectedUser ? (
            <>
              <Card style={styles.card}>
                <View style={styles.userRow}>
                  <View style={styles.flex}>
                    <Text style={styles.userName}>{selectedUser.name}</Text>
                    <Text style={styles.meta}>{selectedUser.email}</Text>
                  </View>
                  <Badge label={selectedUser.role} tone={selectedUser.role === "admin" ? "primary" : "info"} />
                </View>
                <Text style={styles.meta}>
                  Missing permissions block both pages and API calls.
                </Text>
              </Card>

              <Card style={styles.card}>
                <SectionTitle title="Permissions" subtitle={locked ? "Admin has full access" : `${Object.values(values).filter(Boolean).length} granted`} />
                {(data.permissions || []).map((definition) => {
                  const checked = locked ? true : Boolean(values[definition.key]);
                  return (
                    <Pressable
                      key={definition.key}
                      onPress={() => togglePermission(definition.key)}
                      disabled={locked}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked, disabled: locked }}
                      style={[styles.permissionRow, checked && !locked && styles.permissionOn]}
                    >
                      <View style={[styles.checkBox, checked && styles.checkBoxOn]}>
                        {checked ? <Check size={12} color="#ffffff" strokeWidth={2.5} /> : null}
                      </View>
                      <View style={styles.flex}>
                        <Text style={styles.rowTitle}>{definition.label}</Text>
                        <Text style={styles.keyText}>{definition.key}</Text>
                        {definition.description ? (
                          <Text style={styles.meta} numberOfLines={2}>{definition.description}</Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
              </Card>

              <Card style={styles.card}>
                <SectionTitle
                  title="Store access"
                  subtitle="Only ticked stores appear in the store selector; the API refuses the others."
                />
                {(data.stores || []).length === 0 ? (
                  <Text style={styles.meta}>No stores configured.</Text>
                ) : (
                  (data.stores || []).map((store) => {
                    const checked = locked || storeIds.includes(store.id);
                    return (
                      <Pressable
                        key={store.id}
                        onPress={() => toggleStore(store.id)}
                        disabled={locked}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked, disabled: locked }}
                        style={styles.storeRow}
                      >
                        <View style={[styles.checkBox, checked && styles.checkBoxOn]}>
                          {checked ? <Check size={12} color="#ffffff" strokeWidth={2.5} /> : null}
                        </View>
                        <Text style={styles.rowTitle}>{store.name}</Text>
                      </Pressable>
                    );
                  })
                )}
              </Card>

              <Button
                label={locked ? "Admin has full access" : "Save permissions"}
                onPress={() => void save()}
                loading={saving}
                disabled={locked || saving}
                size="lg"
                fullWidth
              />
            </>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { gap: spacing.md },
  userRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  userName: { color: colors.text, fontSize: 14, fontWeight: "700", fontFamily: typography.bold },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  permissionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  permissionOn: { borderColor: colors.primaryBorder, backgroundColor: "rgba(238,242,255,0.5)" },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkBoxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  rowTitle: { color: colors.text, fontSize: 12.5, fontWeight: "600", fontFamily: typography.medium },
  keyText: { color: colors.textMuted, fontSize: 10, fontFamily: typography.mono, marginTop: 1 },
  storeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
});
