import React, { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Check, ClipboardList, Download, ListChecks, RefreshCw } from "lucide-react-native";
import { colors, labelize, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { exportCsv } from "@/lib/export-csv";
import { useAuth } from "@/lib/app-context";
import { formatDateTime, formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { AssignableEmployee, OrdersResponse } from "@/lib/types";
import {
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
  SearchInput,
  SectionTitle,
} from "@/components/ui";
import { AppHeader } from "@/components/AppHeader";
import { StatTile } from "@/components/StatTile";

const STATUSES = [
  { value: "any", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "on-hold", label: "On hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunded", label: "Refunded" },
  { value: "failed", label: "Failed" },
  { value: "return", label: "Return" },
  { value: "resend", label: "Resend" },
  { value: "booked", label: "Booked" },
  { value: "steadfast_pending", label: "Courier pending" },
];

const RANGES = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7days", label: "7D" },
  { value: "30days", label: "30D" },
  { value: "6months", label: "6M" },
  { value: "1year", label: "1Y" },
  { value: "all", label: "All" },
];

const SORTS = [
  { value: "date-desc", label: "Newest" },
  { value: "date-asc", label: "Oldest" },
  { value: "id-desc", label: "ID high" },
  { value: "id-asc", label: "ID low" },
  { value: "modified-desc", label: "Modified" },
];

const BULK_STATUSES = [
  "pending",
  "processing",
  "on-hold",
  "completed",
  "cancelled",
  "failed",
];

export default function OrdersScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [status, setStatus] = useState("any");
  const [range, setRange] = useState("30days");
  const [sort, setSort] = useState("date-desc");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<OrdersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [statusDialog, setStatusDialog] = useState(false);
  const [assignDialog, setAssignDialog] = useState(false);
  const [employees, setEmployees] = useState<AssignableEmployee[]>([]);
  const [assignee, setAssignee] = useState<AssignableEmployee | null>(null);
  const [assignNote, setAssignNote] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (targetPage: number, mode: "initial" | "refresh" = "initial") => {
      if (!can("orders.view")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const query = new URLSearchParams({
          status,
          range,
          sort,
          page: String(targetPage),
        });
        if (appliedSearch) query.set("q", appliedSearch);
        const result = await apiRequest<OrdersResponse>(`/orders?${query.toString()}`);
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load orders."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [appliedSearch, can, range, sort, status],
  );

  useEffect(() => {
    void load(page);
  }, [load, page]);

  const updateFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };

  const toggleSelected = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  };

  const clearSelection = () => {
    setSelectedIds([]);
    setSelectionMode(false);
  };

  const openAssign = async () => {
    setBulkError(null);
    setAssignDialog(true);
    if (employees.length === 0) {
      try {
        const rows = await apiRequest<AssignableEmployee[]>("/users/assignable");
        setEmployees(Array.isArray(rows) ? rows : []);
      } catch (err) {
        setBulkError(getErrorMessage(err, "Could not load employees."));
      }
    }
  };

  const runBulkStatus = async (nextStatus: string) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setBulkError(null);
    setBulkMessage(null);
    try {
      await apiRequest("/orders/bulk", {
        method: "POST",
        body: { ids: selectedIds, status: nextStatus },
      });
      setBulkMessage(`${selectedIds.length} order(s) updated to ${labelize(nextStatus)}.`);
      setStatusDialog(false);
      clearSelection();
      await load(page, "refresh");
    } catch (err) {
      setBulkError(getErrorMessage(err, "Bulk status update failed."));
      setStatusDialog(false);
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkAssign = async () => {
    if (selectedIds.length === 0 || !assignee) {
      setBulkError("Select an employee first.");
      return;
    }
    setBulkBusy(true);
    setBulkError(null);
    setBulkMessage(null);
    try {
      await apiRequest("/orders/bulk-assign", {
        method: "POST",
        body: {
          ids: selectedIds,
          assigneeId: assignee.id,
          assigneeName: assignee.name,
          note: assignNote.trim() || undefined,
        },
      });
      setBulkMessage(`${selectedIds.length} order(s) assigned to ${assignee.name}.`);
      setAssignDialog(false);
      setAssignee(null);
      setAssignNote("");
      clearSelection();
      await load(page, "refresh");
    } catch (err) {
      setBulkError(getErrorMessage(err, "Bulk assign failed."));
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkBook = async () => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setBulkError(null);
    setBulkMessage(null);
    try {
      const results = await apiRequest<Array<{ ok: boolean }>>("/courier/book-orders", {
        method: "POST",
        body: { orderIds: selectedIds },
      });
      const booked = Array.isArray(results) ? results.filter((item) => item.ok).length : 0;
      setBulkMessage(`Booked ${booked} of ${selectedIds.length} selected orders.`);
      clearSelection();
      await load(page, "refresh");
    } catch (err) {
      setBulkError(getErrorMessage(err, "Bulk booking failed."));
    } finally {
      setBulkBusy(false);
    }
  };

  if (!can("orders.view")) {
    return (
      <Screen>
        <AppHeader title="Orders" />
        <Card>
          <EmptyState
            title="Orders access required"
            description="Your account does not have permission to view orders."
          />
        </Card>
      </Screen>
    );
  }

  const symbol = data?.currencySymbol || "৳";
  const rangeLabel = RANGES.find((item) => item.value === range)?.label || range;
  const showInitialLoading = loading && !data;

  const exportCurrent = () => {
    if (!data) return;
    void exportCsv(
      `orders-${range}`,
      ["Order", "Customer", "Phone", "Status", "Total", "Date", "Assignee", "Consignment"],
      data.orders.map((order) => [
        order.number,
        order.customer,
        order.phone || "",
        labelize(order.status),
        order.total,
        order.dateLabel || order.date || "",
        order.assigneeName || "",
        order.courierConsignmentId || "",
      ]),
    );
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(page, "refresh")}>
      <AppHeader title="Orders" subtitle="Live WooCommerce orders" />

      {data?.stats ? (
        <View style={styles.statsRow}>
          <StatTile
            label="Total orders"
            value={formatNumber(data.stats.totalOrders)}
            style={styles.statTile}
          />
          <StatTile
            label="Revenue"
            value={formatMoney(data.stats.totalRevenue, symbol)}
            style={styles.statTile}
          />
          <StatTile
            label="Avg order"
            value={formatMoney(data.stats.averageOrderValue, symbol)}
            style={styles.statTile}
          />
        </View>
      ) : null}

      <SearchInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search order or customer…"
      />

      <ChipRow>
        {STATUSES.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            active={status === option.value}
            onPress={() => updateFilter(setStatus)(option.value)}
          />
        ))}
      </ChipRow>

      <ChipRow>
        {RANGES.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            active={range === option.value}
            onPress={() => updateFilter(setRange)(option.value)}
          />
        ))}
        {SORTS.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            active={sort === option.value}
            onPress={() => updateFilter(setSort)(option.value)}
          />
        ))}
      </ChipRow>

      <SectionTitle
        title="Orders"
        subtitle={
          data
            ? `Live WooCommerce orders · ${rangeLabel} · ${formatNumber(data.totalResults)} orders`
            : undefined
        }
        icon={RefreshCw}
        action={
          <View style={styles.headerActions}>
            <Button
              label="All order tasks"
              variant="secondary"
              size="sm"
              icon={ListChecks}
              onPress={() => router.push("/team-tasks")}
            />
            <Button
              label="Export"
              variant="secondary"
              size="sm"
              icon={Download}
              onPress={exportCurrent}
              disabled={!data || data.orders.length === 0}
            />
            <Button
              label={selectionMode ? "Done" : "Select"}
              variant={selectionMode ? "soft" : "secondary"}
              size="sm"
              onPress={() => {
                if (selectionMode) clearSelection();
                else setSelectionMode(true);
              }}
            />
            <Button
              label="Refresh"
              variant="secondary"
              size="sm"
        icon={ClipboardList}
              onPress={() => void load(page, "refresh")}
            />
          </View>
        }
      />

      {selectionMode ? (
        <Card style={styles.bulkBar}>
          <View style={styles.flex}>
            <Text style={styles.bulkTitle}>{selectedIds.length} selected</Text>
            <Text style={styles.bulkMeta}>Bulk actions apply to selected orders</Text>
          </View>
          <View style={styles.bulkActions}>
            <Button
              label="Status"
              size="sm"
              variant="soft"
              disabled={selectedIds.length === 0 || bulkBusy}
              onPress={() => setStatusDialog(true)}
            />
            {can("orders.edit") ? (
              <Button
                label="Assign"
                size="sm"
                variant="soft"
                disabled={selectedIds.length === 0 || bulkBusy}
                onPress={() => void openAssign()}
              />
            ) : null}
            {can("courier.book") ? (
              <Button
                label="Book selected"
                size="sm"
                variant="soft"
                loading={bulkBusy}
                disabled={selectedIds.length === 0 || bulkBusy}
                onPress={() => void runBulkBook()}
              />
            ) : null}
          </View>
        </Card>
      ) : null}

      {bulkMessage ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{bulkMessage}</Text>
        </View>
      ) : null}
      {bulkError ? (
        <View style={styles.inlineError}>
          <Text style={styles.inlineErrorText}>{bulkError}</Text>
        </View>
      ) : null}

      {showInitialLoading ? <LoadingState label="Loading orders…" /> : null}
      {!showInitialLoading && error && !data ? (
        <ErrorState message={error} onRetry={() => void load(page)} />
      ) : null}
      {error && data ? (
        <View style={styles.inlineError}>
          <Text style={styles.inlineErrorText}>{error}</Text>
        </View>
      ) : null}

      {data && data.orders.length === 0 && !loading ? (
        <Card>
          <EmptyState
            title="No orders found"
            description="Try another status, range or search term."
          />
        </Card>
      ) : null}

      {data && data.orders.length > 0 ? (
        <Card style={styles.listCard}>
          {data.orders.map((order, index) => {
            const tone = toneForStatus(order.status);
            return (
              <Pressable
                key={order.id}
                onPress={() =>
                  selectionMode
                    ? toggleSelected(order.id)
                    : router.push(`/order/${order.id}`)
                }
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.orderRow,
                  index > 0 && styles.rowBorder,
                  selectedIds.includes(order.id) && styles.orderRowSelected,
                  pressed && { backgroundColor: colors.surfacePressed },
                ]}
              >
                <View style={styles.rowTop}>
                  {selectionMode ? (
                    <View
                      style={[
                        styles.selectBox,
                        selectedIds.includes(order.id) && styles.selectBoxOn,
                      ]}
                    >
                      {selectedIds.includes(order.id) ? (
                        <Check size={12} color="#ffffff" strokeWidth={2.5} />
                      ) : null}
                    </View>
                  ) : null}
                  <Text style={styles.orderTitle} numberOfLines={1}>
                    #{order.number} · {order.customer}
                  </Text>
                  <Badge label={labelize(order.status)} tone={tone} />
                </View>
                <View style={styles.rowBottom}>
                  <View style={styles.flex}>
                    <Text style={styles.meta} numberOfLines={1}>
                      {order.dateLabel || (order.date ? formatDateTime(order.date) : "—")}
                      {order.city ? ` · ${order.city}` : ""}
                    </Text>
                    <Text style={styles.meta} numberOfLines={1}>
                      {order.assigneeName ? `Assigned to ${order.assigneeName}` : "Unassigned"}
                      {order.courierConsignmentId
                        ? ` · ${order.courierConsignmentId}`
                        : ""}
                    </Text>
                  </View>
                  <Text style={styles.amount}>{formatMoney(order.total, symbol)}</Text>
                </View>
              </Pressable>
            );
          })}
        </Card>
      ) : null}

      {data && data.totalPages > 1 ? (
        <View style={styles.pagination}>
          <Button
            label="Previous"
            variant="secondary"
            size="sm"
            disabled={page <= 1 || loading}
            onPress={() => setPage((current) => Math.max(1, current - 1))}
          />
          <Text style={styles.pageLabel}>
            {data.page} / {data.totalPages}
          </Text>
          <Button
            label="Next"
            variant="secondary"
            size="sm"
            disabled={page >= data.totalPages || loading}
            onPress={() => setPage((current) => current + 1)}
          />
        </View>
      ) : null}

      <Dialog
        visible={statusDialog}
        title={`Update ${selectedIds.length} order(s)`}
        description="Choose the new WooCommerce status for the selected orders."
        onClose={() => {
          if (!bulkBusy) setStatusDialog(false);
        }}
      >
        <View style={styles.statusGrid}>
          {BULK_STATUSES.map((status) => (
            <Button
              key={status}
              label={labelize(status)}
              variant="secondary"
              size="sm"
              loading={bulkBusy}
              disabled={bulkBusy}
              onPress={() => void runBulkStatus(status)}
            />
          ))}
        </View>
      </Dialog>

      <Dialog
        visible={assignDialog}
        title={`Assign ${selectedIds.length} order(s)`}
        description="Choose an employee for the selected orders."
        onClose={() => {
          if (!bulkBusy) setAssignDialog(false);
        }}
        footer={
          <>
            <Button
              label="Cancel"
              variant="secondary"
              onPress={() => setAssignDialog(false)}
              disabled={bulkBusy}
            />
            <Button
              label="Assign"
              onPress={() => void runBulkAssign()}
              loading={bulkBusy}
              disabled={!assignee || bulkBusy}
            />
          </>
        }
      >
        <ScrollView style={styles.assignList}>
          {employees.filter((employee) => employee.permitted).length === 0 ? (
            <Text style={styles.meta}>No assignable employees for this store.</Text>
          ) : (
            employees
              .filter((employee) => employee.permitted)
              .map((employee) => {
                const active = assignee?.id === employee.id;
                return (
                  <Pressable
                    key={employee.id}
                    onPress={() => setAssignee(employee)}
                    style={[styles.employeeRow, active && styles.employeeRowActive]}
                  >
                    <Text style={[styles.orderTitle, active && { color: colors.primary }]}>
                      {employee.name}
                    </Text>
                    {active ? (
                      <Check size={16} color={colors.primary} strokeWidth={1.5} />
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
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  statTile: { flexBasis: 120, minWidth: 110 },
  listCard: { padding: 0, overflow: "hidden" },
  orderRow: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  orderTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.medium,
    flex: 1,
  },
  rowBottom: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  meta: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: typography.body,
  },
  amount: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.medium,
    fontVariant: ["tabular-nums"],
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  pagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  pageLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontFamily: typography.mono,
  },
  inlineError: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecdd3",
    borderRadius: 12,
    padding: spacing.md,
  },
  inlineErrorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
  headerActions: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  bulkBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    flexWrap: "wrap",
    paddingVertical: spacing.md,
  },
  bulkTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
    fontFamily: typography.bold,
  },
  bulkMeta: { color: colors.textMuted, fontSize: 10.5, marginTop: 2, fontFamily: typography.body },
  bulkActions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  orderRowSelected: { backgroundColor: "rgba(238,242,255,0.55)" },
  selectBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  selectBoxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  successBox: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 12,
    padding: spacing.md,
  },
  successText: { color: colors.success, fontSize: 12, fontFamily: typography.body },
  statusGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  assignList: { maxHeight: 220 },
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
});
