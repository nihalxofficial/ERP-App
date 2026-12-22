import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Check, ClipboardList, Download, RefreshCw, UserPlus, Users } from "lucide-react-native";
import { colors, radii, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { exportCsv } from "@/lib/export-csv";
import { showToast } from "@/lib/toast";
import { formatDate, formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { AssignableEmployee, CustomersResponse } from "@/lib/types";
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

const FILTERS = [
  { value: "all", label: "All customers" },
  { value: "repeat", label: "Repeat buyers" },
  { value: "cancelled", label: "Cancellations" },
  { value: "single", label: "Single order" },
];
const SORTS = [
  { value: "recent", label: "Recent" },
  { value: "orders-desc", label: "Most orders" },
  { value: "spent-desc", label: "Highest spent" },
  { value: "cancelled-desc", label: "Most cancelled" },
];

export default function CustomersScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const canEdit = can("orders.edit");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CustomersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [assignOpen, setAssignOpen] = useState(false);
  const [employees, setEmployees] = useState<AssignableEmployee[]>([]);
  const [assignee, setAssignee] = useState<AssignableEmployee | null>(null);
  const [assignNote, setAssignNote] = useState("");
  const [assigning, setAssigning] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim());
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
        const query = new URLSearchParams({ filter, sort, page: String(targetPage) });
        if (q) query.set("q", q);
        const result = await apiRequest<CustomersResponse>(`/customers?${query.toString()}`);
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load customers."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [can, filter, q, sort],
  );

  useEffect(() => {
    void load(page);
  }, [load, page]);

  if (!can("orders.view")) {
    return (
      <Screen>
        <AppHeader title="Customers" />
        <Card>
          <EmptyState title="Orders access required" description="Your account cannot view customers." />
        </Card>
      </Screen>
    );
  }

  const symbol = data?.currencySymbol || "৳";
  const exportCurrent = () => {
    if (!data) return;
    void exportCsv(
      `customers-${filter}`,
      ["Name", "Phone", "Email", "City", "Orders", "Cancelled", "Total Spent", "Last Order", "Assignee"],
      data.customers.map((customer) => [
        customer.name,
        customer.phone || "",
        customer.email || "",
        customer.city || "",
        customer.ordersCount,
        customer.cancelledCount,
        customer.totalSpent,
        customer.lastOrderDate ? formatDate(customer.lastOrderDate) : "",
        customer.assigneeName || "",
      ]),
    );
  };

  const toggleSelected = (id: string) =>
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );

  const openAssign = async () => {
    if (selectedIds.length === 0) return;
    setAssignee(null);
    setAssignNote("");
    setAssignOpen(true);
    if (employees.length === 0) {
      try {
        const rows = await apiRequest<AssignableEmployee[]>("/users/assignable");
        setEmployees(Array.isArray(rows) ? rows : []);
      } catch (err) {
        showToast(getErrorMessage(err, "Could not load employees."), "error");
      }
    }
  };

  const saveAssignment = async () => {
    if (!assignee || selectedIds.length === 0 || !data) return;
    setAssigning(true);
    try {
      const selectedCustomers = data.customers.filter((customer) =>
        selectedIds.includes(customer.id),
      );
      if (selectedCustomers.length === 1) {
        const customer = selectedCustomers[0];
        await apiRequest("/customers/assign", {
          method: "POST",
          body: {
            customerKey: customer.id,
            customerName: customer.name,
            assigneeId: assignee.id,
            assigneeName: assignee.name,
            note: assignNote.trim() || undefined,
          },
        });
      } else {
        await apiRequest("/customers/assign/bulk", {
          method: "POST",
          body: {
            items: selectedCustomers.map((customer) => ({
              customerKey: customer.id,
              customerName: customer.name,
            })),
            assigneeId: assignee.id,
            assigneeName: assignee.name,
            note: assignNote.trim() || undefined,
          },
        });
      }
      showToast(
        `${selectedCustomers.length} customer(s) assigned.`,
        "success",
      );
      setAssignOpen(false);
      setSelectedIds([]);
      setSelectionMode(false);
      setAssignee(null);
      setAssignNote("");
      await load(page, "refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not assign customer(s)."), "error");
    } finally {
      setAssigning(false);
    }
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(page, "refresh")}>
      <AppHeader title="Customers" subtitle="Buyers, repeat purchases and cancellations" />

      <SearchInput value={search} onChangeText={setSearch} placeholder="Name, phone, email, city…" />

      <ChipRow>
        {FILTERS.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            active={filter === option.value}
            onPress={() => {
              setFilter(option.value);
              setPage(1);
            }}
          />
        ))}
      </ChipRow>
      <ChipRow>
        {SORTS.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            active={sort === option.value}
            onPress={() => {
              setSort(option.value);
              setPage(1);
            }}
          />
        ))}
      </ChipRow>

      {data?.stats ? (
        <View style={styles.statsRow}>
          <StatTile label="Customers" value={formatNumber(data.stats.totalCustomers)} />
          <StatTile label="Repeat buyers" value={formatNumber(data.stats.repeatCustomers)} />
          <StatTile label="Orders" value={formatNumber(data.stats.totalOrders)} />
          <StatTile
            label="With cancellations"
            value={formatNumber(data.stats.customersWithCancellations)}
          />
        </View>
      ) : null}

      <SectionTitle
        title="Customers"
        subtitle={data ? `${formatNumber(data.totalResults)} customers` : undefined}
        icon={Users}
        tone="primary"
        action={
          <View style={styles.headerActions}>
            <Button
              label="All customer tasks"
              size="sm"
              variant="secondary"
              icon={ClipboardList}
              onPress={() => router.push("/team-tasks")}
            />
            {canEdit ? (
              <>
                <Button
                  label={selectionMode ? "Done" : "Select"}
                  size="sm"
                  variant={selectionMode ? "soft" : "secondary"}
                  onPress={() => {
                    if (selectionMode) {
                      setSelectionMode(false);
                      setSelectedIds([]);
                    } else {
                      setSelectionMode(true);
                    }
                  }}
                />
                <Button
                  label={`Assign${selectedIds.length ? ` (${selectedIds.length})` : ""}`}
                  size="sm"
                  variant="soft"
                  icon={UserPlus}
                  disabled={selectedIds.length === 0}
                  onPress={() => void openAssign()}
                />
              </>
            ) : null}
            <Button
              label="Export"
              size="sm"
              variant="secondary"
              icon={Download}
              onPress={exportCurrent}
              disabled={!data || data.customers.length === 0}
            />
            <Button
              label="Refresh"
              size="sm"
              variant="secondary"
              icon={RefreshCw}
              onPress={() => void load(page, "refresh")}
            />
          </View>
        }
      />

      {loading && !data ? <LoadingState label="Loading customers…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load(page)} /> : null}
      {error && data ? (
        <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View>
      ) : null}
      {data && data.customers.length === 0 && !loading ? (
        <Card><EmptyState title="No customers found" description="Try another search or filter." /></Card>
      ) : null}

      {data && data.customers.length > 0 ? (
        <View style={styles.list}>
          {data.customers.map((customer) => (
            <Pressable
              key={customer.id}
              onPress={() =>
                selectionMode
                  ? toggleSelected(customer.id)
                  : router.push(`/customer/${encodeURIComponent(customer.id)}`)
              }
              accessibilityRole="button"
              style={({ pressed }) => [styles.cardPress, pressed && { opacity: 0.86 }]}
            >
              <Card style={[styles.customerCard, selectedIds.includes(customer.id) && styles.customerSelected]}>
                <View style={styles.rowTop}>
                  {selectionMode ? (
                    <View
                      style={[
                        styles.selectBox,
                        selectedIds.includes(customer.id) && styles.selectBoxOn,
                      ]}
                    >
                      {selectedIds.includes(customer.id) ? (
                        <Check size={12} color="#ffffff" strokeWidth={2.5} />
                      ) : null}
                    </View>
                  ) : null}
                  <View style={styles.flex}>
                    <Text style={styles.name} numberOfLines={1}>{customer.name || "Customer"}</Text>
                    <Text style={styles.meta} numberOfLines={1}>
                      {[customer.phone, customer.email].filter(Boolean).join(" · ") || "No contact"}
                    </Text>
                  </View>
                  {customer.cancelledCount > 0 ? (
                    <Badge label={`${customer.cancelledCount} cancelled`} tone="danger" />
                  ) : null}
                </View>
                <Text style={styles.meta} numberOfLines={1}>
                  {[customer.city, customer.address].filter(Boolean).join(" · ")}
                </Text>
                <View style={styles.rowBottom}>
                  <Text style={styles.statText}>{customer.ordersCount} orders</Text>
                  <Text style={styles.amount}>{formatMoney(customer.totalSpent, symbol)}</Text>
                </View>
                <View style={styles.rowBottom}>
                  <Text style={styles.meta} numberOfLines={1}>
                    Last: {customer.lastOrderDate ? formatDate(customer.lastOrderDate) : "—"}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {customer.assigneeName ? `Assigned: ${customer.assigneeName}` : "Unassigned"}
                  </Text>
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      ) : null}

      {data && data.totalPages > 1 ? (
        <View style={styles.pagination}>
          <Button label="Previous" variant="secondary" size="sm" disabled={page <= 1 || loading} onPress={() => setPage((p) => Math.max(1, p - 1))} />
          <Text style={styles.pageLabel}>{data.page} / {data.totalPages}</Text>
          <Button label="Next" variant="secondary" size="sm" disabled={page >= data.totalPages || loading} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}

      <Dialog
        visible={assignOpen}
        title={`Assign ${selectedIds.length} customer(s)`}
        description="Choose an employee and optionally add a note."
        onClose={() => setAssignOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setAssignOpen(false)} disabled={assigning} />
            <Button label="Assign" onPress={() => void saveAssignment()} loading={assigning} disabled={!assignee || assigning} />
          </>
        }
      >
        <View style={styles.employeeList}>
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
                    style={[styles.employeeRow, active && styles.employeeActive]}
                  >
                    <Text style={[styles.name, active && { color: colors.primary }]}>{employee.name}</Text>
                    {active ? <Badge label="Selected" tone="primary" /> : null}
                  </Pressable>
                );
              })
          )}
        </View>
        <Field label="Assignment note" value={assignNote} onChangeText={setAssignNote} placeholder="Optional note" multiline />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  headerActions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  list: { gap: spacing.md },
  cardPress: { flex: 1 },
  customerCard: { gap: spacing.sm },
  customerSelected: { borderColor: colors.primaryBorder, backgroundColor: "rgba(238,242,255,0.5)" },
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
  employeeList: { maxHeight: 220 },
  employeeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    marginBottom: spacing.sm,
  },
  employeeActive: { borderColor: colors.primaryBorder, backgroundColor: colors.primarySoft },
  rowTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  rowBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  name: { color: colors.text, fontSize: 14, fontWeight: "700", fontFamily: typography.bold },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body, flexShrink: 1 },
  statText: { color: colors.textSecondary, fontSize: 11, fontWeight: "600", fontFamily: typography.medium },
  amount: { color: colors.text, fontSize: 13, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  pageLabel: { color: colors.textSecondary, fontSize: 12, fontFamily: typography.mono },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: 12, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
