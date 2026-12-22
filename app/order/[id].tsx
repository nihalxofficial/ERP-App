import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Pencil, Truck, UserPlus } from "lucide-react-native";
import { colors, labelize, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import {
  formatDateTime,
  formatMoney,
  formatNumber,
  getErrorMessage,
} from "@/lib/format";
import type {
  AssignableEmployee,
  OrderAssignment,
  OrderDetail,
  OrderTimelineEntry,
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

const EDITABLE_STATUSES = [
  "pending",
  "processing",
  "on-hold",
  "completed",
  "cancelled",
  "failed",
];

type ActivityRow = {
  id: number;
  action: string;
  detail?: string;
  actorName?: string;
  createdAt: string;
};

export default function OrderDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const orderId = Number(params.id);
  const { can } = useAuth();
  const canEdit = can("orders.edit");

  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [assignments, setAssignments] = useState<OrderAssignment[]>([]);
  const [timeline, setTimeline] = useState<OrderTimelineEntry[]>([]);
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [employees, setEmployees] = useState<AssignableEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState(false);

  const [note, setNote] = useState("");
  const [customerNote, setCustomerNote] = useState(false);
  const [savingNote, setSavingNote] = useState(false);

  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState<AssignableEmployee | null>(null);
  const [assignNote, setAssignNote] = useState("");
  const [savingAssign, setSavingAssign] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [editStatus, setEditStatus] = useState("pending");
  const [editCod, setEditCod] = useState("");
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editInvoice, setEditInvoice] = useState("");
  const [editCustomerNote, setEditCustomerNote] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("orders.view")) {
        setLoading(false);
        return;
      }
      if (!Number.isInteger(orderId) || orderId <= 0) {
        setError("Invalid order ID.");
        setLoading(false);
        return;
      }
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const requests: Promise<unknown>[] = [
          apiRequest<OrderDetail>(`/orders/${orderId}`),
          apiRequest<OrderAssignment[]>(`/orders/${orderId}/assignments`),
          apiRequest<OrderTimelineEntry[]>(`/orders/${orderId}/timeline`),
          apiRequest<ActivityRow[]>(`/orders/${orderId}/activity`),
        ];
        if (canEdit) {
          requests.push(apiRequest<AssignableEmployee[]>("/users/assignable"));
        }
        const [detailData, assignmentData, timelineData, activityData, employeeData] =
          (await Promise.all(requests)) as [
            OrderDetail,
            OrderAssignment[],
            OrderTimelineEntry[],
            ActivityRow[],
            AssignableEmployee[] | undefined,
          ];
        setDetail(detailData);
        setAssignments(Array.isArray(assignmentData) ? assignmentData : []);
        setTimeline(Array.isArray(timelineData) ? timelineData : []);
        setActivity(Array.isArray(activityData) ? activityData : []);
        if (canEdit) {
          setEmployees(Array.isArray(employeeData) ? employeeData : []);
        }
      } catch (err) {
        setError(getErrorMessage(err, "Could not load this order."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [can, canEdit, orderId],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  if (!can("orders.view")) {
    return (
      <Screen>
        <BackHeader title="Order" onBack={() => router.back()} />
        <Card>
          <EmptyState
            title="Orders access required"
            description="Your account does not have permission to view this order."
          />
        </Card>
      </Screen>
    );
  }

  const feed = useMemo(() => {
    const items = [
      ...timeline.map((entry) => ({
        id: `t-${entry.id}`,
        title: labelize(entry.type || "update"),
        body: entry.message,
        actor: entry.actor || "",
        time: entry.createdAt,
      })),
      ...activity.map((entry) => ({
        id: `a-${entry.id}`,
        title: labelize(entry.action),
        body: entry.detail || "",
        actor: entry.actorName || "",
        time: entry.createdAt,
      })),
    ];
    return items.sort(
      (a, b) => new Date(b.time).getTime() - new Date(a.time).getTime(),
    );
  }, [activity, timeline]);

  const handleStatus = async (status: string) => {
    if (!detail || status === detail.status) return;
    setSavingStatus(true);
    setActionError(null);
    try {
      const updated = await apiRequest<OrderDetail>(`/orders/${orderId}`, {
        method: "PATCH",
        body: { status },
      });
      setDetail(updated);
      void load("refresh");
    } catch (err) {
      setActionError(getErrorMessage(err, "Could not update order status."));
    } finally {
      setSavingStatus(false);
    }
  };

  const handleAddNote = async () => {
    if (!note.trim()) {
      setActionError("Write a note first.");
      return;
    }
    setSavingNote(true);
    setActionError(null);
    try {
      await apiRequest(`/orders/${orderId}/notes`, {
        method: "POST",
        body: { note: note.trim(), customerNote },
      });
      setNote("");
      setCustomerNote(false);
      await load("refresh");
    } catch (err) {
      setActionError(getErrorMessage(err, "Could not add note."));
    } finally {
      setSavingNote(false);
    }
  };

  const openEdit = () => {
    if (!detail) return;
    setEditStatus(detail.status);
    setEditCod(String(detail.codCap ?? detail.total ?? 0));
    setEditName(detail.customerName || `${detail.firstName || ""} ${detail.lastName || ""}`.trim());
    setEditPhone(detail.phone || "");
    setEditAddress(detail.address || detail.address1 || "");
    setEditInvoice(detail.invoice || "");
    setEditCustomerNote(detail.customerNote || "");
    setEditError(null);
    setEditOpen(true);
  };

  const handleSaveEdit = async () => {
    setSavingEdit(true);
    setEditError(null);
    try {
      const payload: Record<string, unknown> = {
        status: editStatus,
        codAmount: Number(editCod) || 0,
        name: editName.trim(),
        phone: editPhone.trim(),
        address: editAddress.trim(),
        invoice: editInvoice.trim(),
        customerNote: editCustomerNote.trim(),
      };
      const updated = await apiRequest<OrderDetail>(`/orders/${orderId}`, {
        method: "PATCH",
        body: payload,
      });
      setDetail(updated);
      setEditOpen(false);
      await load("refresh");
    } catch (err) {
      setEditError(getErrorMessage(err, "Could not save order."));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAssign = async () => {
    if (!selectedAssignee) {
      setActionError("Select an employee.");
      return;
    }
    setSavingAssign(true);
    setActionError(null);
    try {
      await apiRequest(`/orders/${orderId}/assignments`, {
        method: "POST",
        body: {
          assigneeId: selectedAssignee.id,
          assigneeName: selectedAssignee.name,
          note: assignNote.trim() || undefined,
        },
      });
      setAssignOpen(false);
      setSelectedAssignee(null);
      setAssignNote("");
      await load("refresh");
    } catch (err) {
      setActionError(getErrorMessage(err, "Could not assign order."));
    } finally {
      setSavingAssign(false);
    }
  };

  if (loading && !detail) {
    return (
      <Screen>
        <BackHeader title={`Order #${Number.isFinite(orderId) ? orderId : ""}`} onBack={() => router.back()} />
        <LoadingState label="Loading order…" />
      </Screen>
    );
  }

  if (error && !detail) {
    return (
      <Screen>
        <BackHeader title="Order" onBack={() => router.back()} />
        <ErrorState message={error} onRetry={() => void load("initial")} />
      </Screen>
    );
  }

  if (!detail) return null;

  const symbol = detail.currencySymbol || "৳";
  const statusTone = toneForStatus(detail.status);
  const address = [
    detail.address || detail.address1,
    detail.address2,
    detail.city,
    detail.state,
    detail.postcode,
    detail.country,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title={`Order #${detail.number}`}
        subtitle={detail.dateLabel}
        onBack={() => router.back()}
        right={
          <View style={styles.headerActions}>
            <Badge label={labelize(detail.status)} tone={statusTone} />
            {canEdit ? (
              <Button
                label="Edit"
                size="sm"
                variant="secondary"
                icon={Pencil}
                onPress={openEdit}
              />
            ) : null}
          </View>
        }
      />

      {actionError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{actionError}</Text>
        </View>
      ) : null}

      <Card style={styles.summaryCard}>
        <View style={styles.summaryTop}>
          <View>
            <Text style={styles.amountLarge}>{formatMoney(detail.total, symbol)}</Text>
            <Text style={styles.meta}>
              {detail.paid ? "Paid" : "Unpaid"}
              {detail.paymentMethod ? ` · ${detail.paymentMethod}` : ""}
            </Text>
          </View>
          <View style={styles.summaryRight}>
            <Badge label={labelize(detail.status)} tone={statusTone} />
            {detail.courier?.consignmentId ? (
              <Text style={styles.consignment}>{detail.courier.consignmentId}</Text>
            ) : null}
          </View>
        </View>
        <Divider />
        <InfoRow label="COD amount" value={formatMoney(detail.codCap ?? detail.total, symbol)} />
        {detail.refundedTotal ? (
          <InfoRow label="Refunded" value={formatMoney(detail.refundedTotal, symbol)} />
        ) : null}
        <InfoRow label="Subtotal" value={formatMoney(detail.subtotal ?? detail.total, symbol)} />
        <InfoRow label="Shipping" value={formatMoney(detail.shippingTotal ?? 0, symbol)} />
        <InfoRow label="Discount" value={formatMoney(detail.discountTotal ?? 0, symbol)} />
        <InfoRow label="Invoice" value={detail.invoice || "—"} mono />
      </Card>

      {canEdit ? (
        <Card style={styles.sectionCard}>
          <SectionTitle title="Status" subtitle="Update the WooCommerce order status" />
          <ChipRow>
            {EDITABLE_STATUSES.map((status) => (
              <Chip
                key={status}
                label={labelize(status)}
                active={detail.status === status}
                onPress={() => void handleStatus(status)}
              />
            ))}
          </ChipRow>
          {savingStatus ? <Text style={styles.meta}>Updating status…</Text> : null}
        </Card>
      ) : null}

      <Card style={styles.sectionCard}>
        <SectionTitle
          title="Assignments"
          action={
            canEdit ? (
              <Button
                label="Assign"
                size="sm"
                variant="soft"
                icon={UserPlus}
                onPress={() => setAssignOpen(true)}
              />
            ) : undefined
          }
        />
        {assignments.length === 0 ? (
          <Text style={styles.muted}>No employee assigned yet.</Text>
        ) : (
          assignments.map((assignment) => (
            <View key={assignment.id} style={styles.assignmentRow}>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>
                  {assignment.assigneeName || assignment.assigneeId}
                </Text>
                {assignment.note ? (
                  <Text style={styles.meta}>{assignment.note}</Text>
                ) : null}
              </View>
              <Badge
                label={labelize(assignment.status)}
                tone={toneForStatus(assignment.status)}
              />
            </View>
          ))
        )}
      </Card>

      <Card style={styles.sectionCard}>
        <SectionTitle title="Customer" />
        <InfoRow label="Name" value={detail.customerName || "—"} />
        <InfoRow label="Phone" value={detail.phone || "—"} mono />
        <InfoRow label="Email" value={detail.email || "—"} />
        <InfoRow label="Address" value={address || "—"} />
        {detail.customerNote ? (
          <InfoRow label="Customer note" value={detail.customerNote} />
        ) : null}
      </Card>

      <Card style={styles.sectionCard}>
        <SectionTitle title="Items" subtitle={`${detail.items?.length || 0} line items`} />
        {(detail.items || []).map((item, index) => (
          <View key={`${item.id}-${index}`} style={styles.itemRow}>
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>{item.name}</Text>
              <Text style={styles.meta}>
                {[item.size, item.sku].filter(Boolean).join(" · ") || "—"}
              </Text>
            </View>
            <View style={styles.itemRight}>
              <Text style={styles.rowTitle}>
                {formatNumber(item.quantity)} × {formatMoney(item.price, symbol)}
              </Text>
              <Text style={styles.meta}>{formatMoney(item.total ?? item.subtotal ?? 0, symbol)}</Text>
            </View>
          </View>
        ))}
      </Card>

      <Card style={styles.sectionCard}>
        <SectionTitle title="Courier" />
        {detail.courier?.consignmentId || detail.courier?.trackingCode ? (
          <>
            <InfoRow label="Consignment" value={detail.courier.consignmentId || "—"} mono />
            <InfoRow label="Tracking" value={detail.courier.trackingCode || "—"} mono />
            <InfoRow label="Status" value={labelize(detail.courier.status)} />
          </>
        ) : (
          <Text style={styles.muted}>No courier parcel booked for this order yet.</Text>
        )}
        {can("courier.book") && !detail.courier?.consignmentId ? (
          <Button
            label="Send to Courier"
            variant="soft"
            icon={Truck}
            onPress={() => router.push(`/courier-book?orderId=${orderId}`)}
          />
        ) : null}
      </Card>

      <Card style={styles.sectionCard}>
        <SectionTitle title="Notes" subtitle={`${detail.notes?.length || 0} notes`} />
        {(detail.notes || []).length === 0 ? (
          <Text style={styles.muted}>No notes yet.</Text>
        ) : (
          (detail.notes || []).map((item, index) => (
            <View key={`${item.id}-${index}`} style={styles.noteRow}>
              <View style={styles.noteHeader}>
                <Text style={styles.rowTitle}>
                  {item.customerNote ? "Customer note" : "Internal note"}
                </Text>
                <Text style={styles.meta}>{item.dateLabel || ""}</Text>
              </View>
              <Text style={styles.noteBody}>{item.note}</Text>
            </View>
          ))
        )}

        {canEdit ? (
          <View style={styles.noteForm}>
            <Field
              label="Add note"
              value={note}
              onChangeText={setNote}
              placeholder="Write a note…"
              multiline
            />
            <CheckBox
              checked={customerNote}
              onToggle={() => setCustomerNote((value) => !value)}
              label="Send to customer"
            />
            <Button
              label="Add note"
              variant="secondary"
              onPress={() => void handleAddNote()}
              loading={savingNote}
              disabled={savingNote}
            />
          </View>
        ) : null}
      </Card>

      <Card style={styles.sectionCard}>
        <SectionTitle title="Timeline" subtitle="Tracking updates and activity" />
        {feed.length === 0 ? (
          <Text style={styles.muted}>No timeline entries yet.</Text>
        ) : (
          feed.map((item, index) => (
            <View key={item.id} style={styles.timelineRow}>
              <View style={styles.timelineRail}>
                <View style={styles.timelineDot} />
                {index < feed.length - 1 ? <View style={styles.timelineLine} /> : null}
              </View>
              <View style={[styles.flex, styles.timelineBody]}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                {item.body ? <Text style={styles.noteBody}>{item.body}</Text> : null}
                <Text style={styles.meta}>
                  {[item.actor, formatDateTime(item.time)].filter(Boolean).join(" · ")}
                </Text>
              </View>
            </View>
          ))
        )}
      </Card>

      <Dialog
        visible={editOpen}
        title={`Edit order #${detail.number}`}
        description="Save changes to WooCommerce and update the order record."
        onClose={() => {
          if (!savingEdit) setEditOpen(false);
        }}
        footer={
          <>
            <Button
              label="Cancel"
              variant="secondary"
              onPress={() => setEditOpen(false)}
              disabled={savingEdit}
            />
            <Button
              label="Save to WooCommerce"
              onPress={() => void handleSaveEdit()}
              loading={savingEdit}
              disabled={savingEdit}
            />
          </>
        }
      >
        <ScrollView style={styles.editScroll} keyboardShouldPersistTaps="handled">
          <View style={styles.editContent}>
            {editError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{editError}</Text>
              </View>
            ) : null}
            <Button
              label="Assign employee"
              variant="soft"
              icon={UserPlus}
              onPress={() => {
                setEditOpen(false);
                setAssignOpen(true);
              }}
            />
            <Text style={styles.editLabel}>Status</Text>
            <ChipRow>
              {EDITABLE_STATUSES.map((status) => (
                <Chip
                  key={status}
                  label={labelize(status)}
                  active={editStatus === status}
                  onPress={() => setEditStatus(status)}
                />
              ))}
            </ChipRow>
            <Field label="COD amount" value={editCod} onChangeText={setEditCod} keyboardType="decimal-pad" />
            <Field label="Name" value={editName} onChangeText={setEditName} />
            <Field label="Phone" value={editPhone} onChangeText={setEditPhone} keyboardType="phone-pad" />
            <Field label="Address" value={editAddress} onChangeText={setEditAddress} multiline />
            <Field label="Invoice" value={editInvoice} onChangeText={setEditInvoice} autoCapitalize="characters" />
            <Field label="Customer note" value={editCustomerNote} onChangeText={setEditCustomerNote} multiline />
          </View>
        </ScrollView>
      </Dialog>

      <Dialog
        visible={assignOpen}
        title="Assign employee"
        description="Choose an employee for this order. Existing assignment is replaced."
        onClose={() => setAssignOpen(false)}
        footer={
          <>
            <Button
              label="Cancel"
              variant="secondary"
              onPress={() => setAssignOpen(false)}
              disabled={savingAssign}
            />
            <Button
              label="Assign"
              onPress={() => void handleAssign()}
              loading={savingAssign}
              disabled={!selectedAssignee || savingAssign}
            />
          </>
        }
      >
        <ScrollView style={styles.dialogList}>
          {employees.filter((employee) => employee.permitted).length === 0 ? (
            <Text style={styles.muted}>No assignable employees for this store.</Text>
          ) : (
            employees
              .filter((employee) => employee.permitted)
              .map((employee) => {
                const active = selectedAssignee?.id === employee.id;
                return (
                  <Pressable
                    key={employee.id}
                    onPress={() => setSelectedAssignee(employee)}
                    style={[styles.employeeRow, active && styles.employeeRowActive]}
                  >
                    <Text style={[styles.rowTitle, active && { color: colors.primary }]}>
                      {employee.name}
                    </Text>
                    {active ? (
                      <Text style={styles.selectedText}>Selected</Text>
                    ) : null}
                  </Pressable>
                );
              })
          )}
        </ScrollView>
        <Field
          label="Assignment note"
          value={assignNote}
          onChangeText={setAssignNote}
          placeholder="Optional note"
          multiline
        />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  summaryCard: { gap: spacing.sm },
  sectionCard: { gap: spacing.md },
  summaryTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  summaryRight: { alignItems: "flex-end", gap: 6 },
  amountLarge: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "600",
    fontFamily: typography.medium,
    fontVariant: ["tabular-nums"],
  },
  meta: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: typography.body,
  },
  muted: { color: colors.textMuted, fontSize: 12, fontFamily: typography.body },
  consignment: {
    color: colors.textSecondary,
    fontSize: 11,
    fontFamily: typography.mono,
  },
  rowTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "500",
    fontFamily: typography.medium,
  },
  assignmentRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  itemRight: { alignItems: "flex-end", gap: 2 },
  noteRow: {
    gap: 4,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  noteHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  noteBody: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.body,
  },
  noteForm: { gap: spacing.md, marginTop: spacing.sm },
  timelineRow: { flexDirection: "row", gap: spacing.md },
  timelineRail: { width: 12, alignItems: "center" },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginTop: 5,
  },
  timelineLine: {
    flex: 1,
    width: 1,
    backgroundColor: colors.border,
    marginTop: 4,
  },
  timelineBody: { gap: 2, paddingBottom: spacing.md },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecdd3",
    borderRadius: 12,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
  dialogList: { maxHeight: 260 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  editScroll: { maxHeight: 420 },
  editContent: { gap: spacing.md, paddingBottom: spacing.xs },
  editLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "500",
    fontFamily: typography.medium,
  },
  employeeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: spacing.sm,
  },
  employeeRowActive: { borderColor: "#c7d2fe", backgroundColor: colors.primarySoft },
  selectedText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
});
