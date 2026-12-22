import React, { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Phone, UserPlus, X } from "lucide-react-native";
import { colors, radii, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { formatDate, formatDateTime, formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type {
  AssignableEmployee,
  CustomerDetailData,
  CustomerNote,
} from "@/lib/types";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  CheckBox,
  Chip,
  ChipRow,
  Dialog,
  Divider,
  EmptyState,
  ErrorState,
  Field,
  InfoRow,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";

export default function CustomerDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const customerId = decodeURIComponent(String(params.id || ""));
  const { can } = useAuth();
  const canEdit = can("orders.edit");

  const [detail, setDetail] = useState<CustomerDetailData | null>(null);
  const [notes, setNotes] = useState<CustomerNote[]>([]);
  const [employees, setEmployees] = useState<AssignableEmployee[]>([]);
  const [noteText, setNoteText] = useState("");
  const [notePhone, setNotePhone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignee, setAssignee] = useState<AssignableEmployee | null>(null);
  const [assignNote, setAssignNote] = useState("");

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("orders.view") || !customerId) {
        setLoading(false);
        return;
      }
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const encoded = encodeURIComponent(customerId);
        const requests: Promise<unknown>[] = [
          apiRequest<CustomerDetailData>(`/customers/${encoded}`),
          apiRequest<CustomerNote[]>(`/customers/${encoded}/notes`),
        ];
        if (canEdit) requests.push(apiRequest<AssignableEmployee[]>("/users/assignable"));
        const [detailData, noteData, employeeData] = (await Promise.all(requests)) as [
          CustomerDetailData,
          CustomerNote[],
          AssignableEmployee[] | undefined,
        ];
        setDetail(detailData);
        setNotes(Array.isArray(noteData) ? noteData : []);
        if (canEdit) setEmployees(Array.isArray(employeeData) ? employeeData : []);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load this customer."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [can, canEdit, customerId],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  if (!can("orders.view")) {
    return (
      <Screen>
        <BackHeader title="Customer" onBack={() => router.back()} />
        <Card><EmptyState title="Orders access required" /></Card>
      </Screen>
    );
  }

  const addNote = async () => {
    if (!noteText.trim()) return;
    setBusy(true);
    try {
      await apiRequest(`/customers/${encodeURIComponent(customerId)}/notes`, {
        method: "POST",
        body: { note: noteText.trim(), phone: notePhone ? detail?.customer.phone : undefined },
      });
      setNoteText("");
      setNotePhone(false);
      showToast("Note added.", "success");
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not add note."), "error");
    } finally {
      setBusy(false);
    }
  };

  const deleteNote = async (noteId: number) => {
    setBusy(true);
    try {
      await apiRequest(`/customers/${encodeURIComponent(customerId)}/notes/${noteId}`, {
        method: "DELETE",
      });
      showToast("Note deleted.", "success");
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not delete note."), "error");
    } finally {
      setBusy(false);
    }
  };

  const assignCustomer = async () => {
    if (!assignee || !detail) return;
    setBusy(true);
    try {
      await apiRequest("/customers/assign", {
        method: "POST",
        body: {
          customerKey: customerId,
          customerName: detail.customer.name,
          assigneeId: assignee.id,
          assigneeName: assignee.name,
          note: assignNote.trim() || undefined,
        },
      });
      setAssignOpen(false);
      setAssignee(null);
      setAssignNote("");
      showToast("Customer assigned.", "success");
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not assign customer."), "error");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !detail) {
    return (
      <Screen>
        <BackHeader title="Customer" onBack={() => router.back()} />
        <LoadingState label="Loading customer…" />
      </Screen>
    );
  }
  if (error && !detail) {
    return (
      <Screen>
        <BackHeader title="Customer" onBack={() => router.back()} />
        <ErrorState message={error} onRetry={() => void load("initial")} />
      </Screen>
    );
  }
  if (!detail) return null;

  const customer = detail.customer;
  const symbol = detail.currencySymbol || "৳";
  const insights = detail.insights;
  const fraud = detail.fraudScore;
  const deliveryRatio = fraud?.deliveryRatio;
  const cancelRatio = fraud?.cancellationRatio;
  const riskLabel =
    deliveryRatio == null
      ? "No courier history"
      : deliveryRatio >= 0.85
        ? "Low risk"
        : deliveryRatio >= 0.6
          ? "Moderate risk"
          : "High risk";
  const riskTone = deliveryRatio == null ? "neutral" : deliveryRatio >= 0.85 ? "success" : deliveryRatio >= 0.6 ? "warning" : "danger";

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title={customer.name || "Customer"}
        subtitle={customer.id}
        onBack={() => router.back()}
        right={
          canEdit ? (
            <Button label="Assign" size="sm" variant="soft" icon={UserPlus} onPress={() => setAssignOpen(true)} />
          ) : undefined
        }
      />

      <Card style={styles.card}>
        <View style={styles.contactRow}>
          <View style={styles.flex}>
            <Text style={styles.name}>{customer.name || "Customer"}</Text>
            <Text style={styles.meta}>{[customer.phone, customer.email].filter(Boolean).join(" · ") || "No contact"}</Text>
          </View>
          <Badge label={riskLabel} tone={riskTone} />
        </View>
        {customer.address ? <Text style={styles.meta}>{[customer.address, customer.city].filter(Boolean).join(", ")}</Text> : null}
        {customer.phone ? (
          <Pressable
            onPress={() => void Linking.openURL(`tel:${customer.phone}`).catch(() => undefined)}
            style={styles.phoneChip}
          >
            <Phone size={13} color={colors.primary} strokeWidth={1.5} />
            <Text style={styles.phoneText}>{customer.phone}</Text>
          </Pressable>
        ) : null}
      </Card>

      <View style={styles.statsRow}>
        <MiniStat label="Orders" value={formatNumber(customer.ordersCount)} />
        <MiniStat label="Total spent" value={formatMoney(customer.totalSpent, symbol)} />
        <MiniStat label="Cancelled" value={formatNumber(customer.cancelledCount)} />
        <MiniStat label="Avg order" value={formatMoney(insights?.averageOrderValue, symbol)} />
      </View>

      <Card style={styles.card}>
        <SectionTitle title="Courier & fraud score" subtitle={riskLabel} />
        <ScoreBar label="Delivery ratio" value={deliveryRatio} tone="success" />
        <ScoreBar label="Cancellation ratio" value={cancelRatio} tone="danger" />
        <InfoRow label="Total reports" value={formatNumber(fraud?.totalReports ?? 0)} />
        {fraud?.volumeBand ? <InfoRow label="Volume band" value={fraud.volumeBand} /> : null}
      </Card>

      <Card style={styles.card}>
        <SectionTitle title="Overview" />
        <InfoRow label="Assigned to" value={insights?.assignedEmployee?.name || customer.assigneeName || "Unassigned"} />
        <InfoRow label="First order" value={insights?.firstOrderDate ? formatDate(insights.firstOrderDate) : "—"} />
        <InfoRow label="Last order" value={insights?.lastOrderDate ? formatDate(insights.lastOrderDate) : "—"} />
        <InfoRow label="Preferred payment" value={insights?.preferredPaymentMethod || "—"} />
        <InfoRow label="COD / Prepaid" value={`${formatNumber(insights?.codCount ?? 0)} / ${formatNumber(insights?.prepaidCount ?? 0)}`} />
        <InfoRow label="Refunded" value={formatMoney(insights?.refundedTotal ?? 0, symbol)} />
      </Card>

      {insights?.topProducts && insights.topProducts.length > 0 ? (
        <Card style={styles.card}>
          <SectionTitle title="Top products" />
          {insights.topProducts.slice(0, 6).map((product, index) => (
            <View key={`${product.name}-${index}`} style={styles.row}>
              <Text style={styles.rowTitle} numberOfLines={1}>{product.name}</Text>
              <Text style={styles.meta}>{formatNumber(product.quantity)} pcs · {formatMoney(product.revenue, symbol)}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <Card style={styles.card}>
        <SectionTitle title="Order history" subtitle={`${detail.orders.length} orders`} />
        {detail.orders.length === 0 ? (
          <Text style={styles.meta}>No orders yet.</Text>
        ) : (
          detail.orders.map((order, index) => (
            <Pressable
              key={order.id}
              onPress={() => router.push(`/order/${order.id}`)}
              style={[styles.orderRow, index > 0 && styles.borderTop]}
            >
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>#{order.number}</Text>
                <Text style={styles.meta}>{order.dateCreated ? formatDate(order.dateCreated) : "—"}</Text>
              </View>
              <Badge label={order.status} tone={toneForStatus(order.status)} />
              <Text style={styles.amount}>{formatMoney(order.total, symbol)}</Text>
            </Pressable>
          ))
        )}
      </Card>

      <Card style={styles.card}>
        <SectionTitle title="Internal notes" subtitle="Staff-only. Never shown to the customer." />
        {notes.length === 0 ? <Text style={styles.meta}>No notes yet.</Text> : null}
        {notes.map((note, index) => (
          <View key={note.id} style={[styles.noteRow, index > 0 && styles.borderTop]}>
            <View style={styles.flex}>
              <Text style={styles.noteBody}>{note.note}</Text>
              <Text style={styles.meta}>
                {[note.createdBy, formatDateTime(note.createdAt)].filter(Boolean).join(" · ")}
              </Text>
            </View>
            {canEdit ? (
              <Pressable onPress={() => void deleteNote(note.id)} disabled={busy} accessibilityLabel="Delete note">
                <X size={15} color={colors.textMuted} strokeWidth={1.5} />
              </Pressable>
            ) : null}
          </View>
        ))}
        {canEdit ? (
          <View style={styles.noteForm}>
            <Field label="Add note" value={noteText} onChangeText={setNoteText} placeholder="Write an internal note…" multiline />
            <CheckBox checked={notePhone} onToggle={() => setNotePhone((v) => !v)} label="Include customer phone" />
            <Button label="Add note" variant="secondary" onPress={() => void addNote()} loading={busy} disabled={busy || !noteText.trim()} />
          </View>
        ) : null}
      </Card>

      <Dialog
        visible={assignOpen}
        title="Assign employee"
        description="Choose an employee for this customer."
        onClose={() => setAssignOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setAssignOpen(false)} disabled={busy} />
            <Button label="Assign" onPress={() => void assignCustomer()} loading={busy} disabled={!assignee || busy} />
          </>
        }
      >
        {employees.filter((e) => e.permitted).length === 0 ? (
          <Text style={styles.meta}>No assignable employees for this store.</Text>
        ) : (
          employees
            .filter((e) => e.permitted)
            .map((employee) => {
              const active = assignee?.id === employee.id;
              return (
                <Pressable
                  key={employee.id}
                  onPress={() => setAssignee(employee)}
                  style={[styles.employeeRow, active && styles.employeeActive]}
                >
                  <Text style={[styles.rowTitle, active && { color: colors.primary }]}>{employee.name}</Text>
                  {active ? <Badge label="Selected" tone="primary" /> : null}
                </Pressable>
              );
            })
        )}
        <Field label="Assignment note" value={assignNote} onChangeText={setAssignNote} placeholder="Optional note" multiline />
      </Dialog>
    </Screen>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.miniStat}>
      <Text style={styles.miniLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.miniValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}

function ScoreBar({ label, value, tone }: { label: string; value: number | null | undefined; tone: "success" | "danger" }) {
  const pct = value == null ? 0 : Math.max(0, Math.min(1, value));
  return (
    <View style={styles.scoreRow}>
      <View style={styles.scoreHeader}>
        <Text style={styles.meta}>{label}</Text>
        <Text style={styles.scoreValue}>{value == null ? "—" : `${Math.round(pct * 100)}%`}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct * 100}%`, backgroundColor: tone === "success" ? colors.success : colors.danger }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { gap: spacing.md },
  contactRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  name: { color: colors.text, fontSize: 17, fontWeight: "700", fontFamily: typography.bold },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  phoneChip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  phoneText: { color: colors.primary, fontSize: 11, fontWeight: "600", fontFamily: typography.medium },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  miniStat: {
    flexGrow: 1,
    flexBasis: 140,
    minWidth: 120,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.72)",
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 4,
  },
  miniLabel: { color: colors.textMuted, fontSize: 9.5, fontWeight: "700", letterSpacing: 0.9, textTransform: "uppercase", fontFamily: typography.bold },
  miniValue: { color: colors.text, fontSize: 18, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
  scoreRow: { gap: 4 },
  scoreHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  scoreValue: { color: colors.textSecondary, fontSize: 11, fontWeight: "600", fontFamily: typography.medium },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.borderSoft, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, paddingVertical: 5 },
  rowTitle: { color: colors.text, fontSize: 13, fontWeight: "600", fontFamily: typography.medium, flex: 1 },
  amount: { color: colors.text, fontSize: 12, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
  orderRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  borderTop: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  noteRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.md, paddingVertical: spacing.sm },
  noteBody: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, fontFamily: typography.body },
  noteForm: { gap: spacing.md, marginTop: spacing.sm },
  employeeRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: spacing.md, borderRadius: radii.md, borderWidth: 1, borderColor: colors.borderSoft, marginBottom: spacing.sm },
  employeeActive: { borderColor: colors.primaryBorder, backgroundColor: colors.primarySoft },
});
