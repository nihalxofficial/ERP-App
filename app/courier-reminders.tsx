import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { BellRing, Download, Plus, Trash2 } from "lucide-react-native";
import { colors, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { exportCsv } from "@/lib/export-csv";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { formatDateTime, getErrorMessage, todayKey } from "@/lib/format";
import type { ReminderItem } from "@/lib/types";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";
import { StatTile } from "@/components/StatTile";

export default function CourierRemindersScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [items, setItems] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReminderItem | null>(null);
  const [form, setForm] = useState({
    type: "Exchange",
    referenceId: "",
    dueAt: `${todayKey()}T12:00`,
    note: "",
  });

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("courier.view")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const data = await apiRequest<{ items: ReminderItem[] }>("/reminders");
        setItems(Array.isArray(data?.items) ? data.items : []);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load reminders."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [can],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  const stats = useMemo(() => {
    const day = todayKey();
    return {
      pending: items.filter((item) => item.status === "pending").length,
      dueToday: items.filter((item) => item.status === "pending" && String(item.dueAt).slice(0, 10) === day).length,
      done: items.filter((item) => item.status === "done").length,
      total: items.length,
    };
  }, [items]);

  if (!can("courier.view")) {
    return (
      <Screen>
        <BackHeader title="Reminders" onBack={() => router.back()} />
        <Card><EmptyState title="Courier access required" /></Card>
      </Screen>
    );
  }

  const addReminder = async () => {
    if (!form.type.trim() || !form.dueAt.trim()) {
      showToast("Type and due time are required.", "error");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("/reminders", {
        method: "POST",
        body: {
          type: form.type,
          referenceId: form.referenceId.trim() || undefined,
          dueAt: form.dueAt.trim(),
          note: form.note.trim() || undefined,
        },
      });
      showToast("Reminder added.", "success");
      setAddOpen(false);
      setForm({ type: "Exchange", referenceId: "", dueAt: `${todayKey()}T12:00`, note: "" });
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not add reminder."), "error");
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (item: ReminderItem, status: "done" | "cancelled") => {
    setBusyId(item.id);
    try {
      await apiRequest(`/reminders/${item.id}`, { method: "PATCH", body: { status } });
      showToast(status === "done" ? "Reminder marked done." : "Reminder cancelled.", "success");
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not update reminder."), "error");
    } finally {
      setBusyId(null);
    }
  };

  const deleteReminder = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await apiRequest(`/reminders/${deleteTarget.id}`, { method: "DELETE" });
      showToast("Reminder deleted.", "success");
      setDeleteTarget(null);
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not delete reminder."), "error");
    } finally {
      setBusyId(null);
    }
  };

  const setField = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title="Courier reminders"
        subtitle="Exchange and reschedule follow-ups"
        onBack={() => router.back()}
        right={<Button label="Add reminder" size="sm" icon={Plus} onPress={() => setAddOpen(true)} />}
      />

      <View style={styles.statsRow}>
        <StatTile label="Pending" value={String(stats.pending)} />
        <StatTile label="Due today" value={String(stats.dueToday)} />
        <StatTile label="Done" value={String(stats.done)} />
        <StatTile label="Total" value={String(stats.total)} />
      </View>

      <SectionTitle
        title="Reminders"
        icon={BellRing}
        tone="warning"
        action={
          <Button
            label="Export"
            size="sm"
            variant="secondary"
            icon={Download}
            disabled={items.length === 0}
            onPress={() =>
              void exportCsv(
                "reminders",
                ["Type", "Reference", "Due At", "Status", "Note", "Created At"],
                items.map((item) => [
                  item.type,
                  item.referenceId || "",
                  formatDateTime(item.dueAt),
                  item.status,
                  item.note || "",
                  formatDateTime(item.createdAt),
                ]),
              )
            }
          />
        }
      />
      {loading && items.length === 0 ? <LoadingState label="Loading reminders…" /> : null}
      {error && items.length === 0 ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {!loading && !error && items.length === 0 ? (
        <Card><EmptyState title="No reminders" description="Add an exchange or reschedule reminder." /></Card>
      ) : null}

      {items.length > 0 ? (
        <View style={styles.list}>
          {items.map((item) => {
            const final = ["done", "cancelled"].includes(item.status);
            return (
              <Card key={item.id} style={styles.card}>
                <View style={styles.rowTop}>
                  <View style={styles.flex}>
                    <Text style={styles.title} numberOfLines={1}>
                      {item.type}{item.referenceId ? ` · ${item.referenceId}` : ""}
                    </Text>
                    <Text style={styles.meta} numberOfLines={1}>Due {formatDateTime(item.dueAt)}</Text>
                  </View>
                  <Badge label={item.status} tone={toneForStatus(item.status)} />
                </View>
                {item.note ? <Text style={styles.note} numberOfLines={3}>{item.note}</Text> : null}
                <View style={styles.actionsRow}>
                  {!final ? (
                    <>
                      <Button label="Mark done" size="sm" variant="soft" loading={busyId === item.id} disabled={busyId === item.id} onPress={() => void setStatus(item, "done")} />
                      <Button label="Cancel" size="sm" variant="secondary" disabled={busyId === item.id} onPress={() => void setStatus(item, "cancelled")} />
                    </>
                  ) : (
                    <Badge label="Final" tone="neutral" />
                  )}
                  <Pressable onPress={() => setDeleteTarget(item)} accessibilityLabel="Delete reminder" style={styles.deleteButton}>
                    <Trash2 size={14} color={colors.danger} strokeWidth={1.5} />
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      ) : null}

      <Dialog
        visible={addOpen}
        title="Add reminder"
        description="Create a follow-up reminder for exchange or reschedule."
        onClose={() => setAddOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setAddOpen(false)} disabled={saving} />
            <Button label="Save reminder" onPress={() => void addReminder()} loading={saving} disabled={saving} />
          </>
        }
      >
        <Field label="Type" value={form.type} onChangeText={(v) => setField("type", v)} placeholder="Exchange or Reschedule" />
        <ChipRow>
          <Chip label="Exchange" active={form.type === "Exchange"} onPress={() => setField("type", "Exchange")} />
          <Chip label="Reschedule" active={form.type === "Reschedule"} onPress={() => setField("type", "Reschedule")} />
        </ChipRow>
        <Field label="Order / parcel reference" value={form.referenceId} onChangeText={(v) => setField("referenceId", v)} placeholder="Invoice or order #" />
        <Field label="Due time" value={form.dueAt} onChangeText={(v) => setField("dueAt", v)} placeholder="YYYY-MM-DDTHH:mm" helper="24-hour date and time; server uses Asia/Dhaka when no timezone is included" />
        <Field label="Note" value={form.note} onChangeText={(v) => setField("note", v)} placeholder="Optional note" multiline />
      </Dialog>

      <Dialog
        visible={Boolean(deleteTarget)}
        title="Delete reminder?"
        description="This removes the reminder permanently."
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setDeleteTarget(null)} disabled={busyId != null} />
            <Button label="Delete" variant="danger" onPress={() => void deleteReminder()} loading={busyId != null} disabled={busyId != null} />
          </>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  list: { gap: spacing.md },
  card: { gap: spacing.sm },
  rowTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  title: { color: colors.text, fontSize: 13, fontWeight: "700", fontFamily: typography.bold },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  note: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, fontFamily: typography.body },
  actionsRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  deleteButton: { marginLeft: "auto", padding: 6 },
});
