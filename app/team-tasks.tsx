import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { CheckCircle2, ClipboardCheck } from "lucide-react-native";
import { colors, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { formatDate, formatNumber, getErrorMessage } from "@/lib/format";
import type {
  AssignmentPage,
  CustomerAssignmentRow,
  OrderAssignmentRow,
} from "@/lib/types";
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
  SearchInput,
  SectionTitle,
} from "@/components/ui";

type Mode = "orders" | "customers";
const STATUS_FILTERS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "done", label: "Done" },
];
const RANGE_FILTERS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "7days", label: "7D" },
  { value: "30days", label: "30D" },
  { value: "6months", label: "6M" },
  { value: "1year", label: "1Y" },
];

export default function TeamTasksScreen() {
  const router = useRouter();
  const { user, can } = useAuth();
  const isAdmin = user?.role === "admin";
  const [mode, setMode] = useState<Mode>("orders");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [range, setRange] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AssignmentPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (targetPage: number, modeRefresh: "initial" | "refresh" = "initial") => {
      if (!user) return;
      if (modeRefresh === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const query = new URLSearchParams({
          status,
          sort: "created-desc",
          range,
          page: String(targetPage),
        });
        if (q) query.set("q", q);
        const path = mode === "orders" ? "/orders/assignments" : "/customers/assignments/page";
        const result = await apiRequest<AssignmentPage>(`${path}?${query.toString()}`);
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, `Could not load ${mode} assignments.`));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [mode, q, range, status, user],
  );

  useEffect(() => {
    void load(page);
  }, [load, page]);

  if (!can("orders.view")) {
    return (
      <Screen>
        <BackHeader title="Team tasks" onBack={() => router.back()} />
        <Card><EmptyState title="Orders access required" /></Card>
      </Screen>
    );
  }

  const markDone = async (row: OrderAssignmentRow | CustomerAssignmentRow) => {
    setBusyId(row.id);
    try {
      const path =
        mode === "orders"
          ? `/orders/${(row as OrderAssignmentRow).orderId}/assignments/${row.id}`
          : `/customers/assignments/${row.id}`;
      await apiRequest(path, { method: "PATCH", body: { status: "done" } });
      showToast(mode === "orders" ? "Assignment marked done." : "Customer assignment marked done.", "success");
      await load(page, "refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not update assignment."), "error");
    } finally {
      setBusyId(null);
    }
  };

  const rows = data?.rows || [];

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(page, "refresh")}>
      <BackHeader
        title="Team tasks"
        subtitle="Order and customer assignment queues"
        onBack={() => router.back()}
      />
      <ChipRow>
        <Chip label="Order assignments" active={mode === "orders"} onPress={() => { setMode("orders"); setPage(1); setData(null); setLoading(true); }} />
        <Chip label="Customer assignments" active={mode === "customers"} onPress={() => { setMode("customers"); setPage(1); setData(null); setLoading(true); }} />
      </ChipRow>
      <SearchInput value={search} onChangeText={setSearch} placeholder="Search assignments…" />
      <ChipRow>
        {STATUS_FILTERS.map((option) => (
          <Chip key={option.value} label={option.label} active={status === option.value} onPress={() => { setStatus(option.value); setPage(1); }} />
        ))}
      </ChipRow>
      <ChipRow>
        {RANGE_FILTERS.map((option) => (
          <Chip key={option.value} label={option.label} active={range === option.value} onPress={() => { setRange(option.value); setPage(1); }} />
        ))}
      </ChipRow>

      {data?.stats ? (
        <View style={styles.statsRow}>
          <MiniStat label="Total" value={data.stats.total} />
          <MiniStat label="Done" value={data.stats.done} />
          <MiniStat label="Pending" value={data.stats.pending} />
        </View>
      ) : null}

      <SectionTitle
        title={mode === "orders" ? "Order assignments" : "Customer assignments"}
        subtitle={data ? `${formatNumber(data.totalResults)} assignments` : undefined}
        icon={ClipboardCheck}
        tone="success"
      />

      {loading && !data ? <LoadingState label="Loading tasks…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load(page)} /> : null}
      {error && data ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
      {data && rows.length === 0 && !loading ? (
        <Card><EmptyState title="No assignments" description="Assignments appear when orders or customers are assigned." /></Card>
      ) : null}

      {rows.length > 0 ? (
        <View style={styles.list}>
          {rows.map((row) => {
            const orderRow = row as OrderAssignmentRow;
            const customerRow = row as CustomerAssignmentRow;
            const canMark =
              row.status !== "done" &&
              (isAdmin || row.assigneeId === user?.id);
            return (
              <Pressable
                key={row.id}
                onPress={() => {
                  if (mode === "orders" && orderRow.orderId) router.push(`/order/${orderRow.orderId}`);
                  else if (mode === "customers" && customerRow.customerKey) router.push(`/customer/${encodeURIComponent(customerRow.customerKey)}`);
                }}
                accessibilityRole="button"
              >
                <Card style={styles.card}>
                  <View style={styles.rowTop}>
                    <View style={styles.flex}>
                      <Text style={styles.title} numberOfLines={1}>
                        {mode === "orders"
                          ? `Order #${orderRow.orderNumber || orderRow.orderId} · ${orderRow.customerName || ""}`
                          : customerRow.customerName || customerRow.customerKey}
                      </Text>
                      <Text style={styles.meta} numberOfLines={1}>
                        Assigned to {row.assigneeName || row.assigneeId}
                      </Text>
                    </View>
                    <Badge label={row.status} tone={toneForStatus(row.status)} />
                  </View>
                  {row.note ? <Text style={styles.note}>{row.note}</Text> : null}
                  <View style={styles.rowBottom}>
                    <Text style={styles.meta}>{formatDate(row.createdAt)}</Text>
                    {canMark ? (
                      <Button
                        label="Mark done"
                        size="sm"
                        variant="soft"
                        icon={CheckCircle2}
                        loading={busyId === row.id}
                        disabled={busyId === row.id}
                        onPress={() => void markDone(row)}
                      />
                    ) : null}
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {data && data.totalPages > 1 ? (
        <View style={styles.pagination}>
          <Button label="Previous" variant="secondary" size="sm" disabled={page <= 1 || loading} onPress={() => setPage((p) => Math.max(1, p - 1))} />
          <Text style={styles.pageLabel}>{data.page} / {data.totalPages}</Text>
          <Button label="Next" variant="secondary" size="sm" disabled={page >= data.totalPages || loading} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}
    </Screen>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.miniStat}>
      <Text style={styles.miniLabel}>{label}</Text>
      <Text style={styles.miniValue}>{formatNumber(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  miniStat: {
    flexGrow: 1,
    flexBasis: 120,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderWidth: 1,
    borderColor: "rgba(226,232,240,0.72)",
    borderRadius: 16,
    padding: spacing.md,
    gap: 4,
  },
  miniLabel: { color: colors.textMuted, fontSize: 10, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", fontFamily: typography.bold },
  miniValue: { color: colors.text, fontSize: 20, fontWeight: "700", fontFamily: typography.bold },
  list: { gap: spacing.md },
  card: { gap: spacing.sm },
  rowTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  rowBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  title: { color: colors.text, fontSize: 12.5, fontWeight: "700", fontFamily: typography.bold },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  note: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, fontFamily: typography.body },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  pageLabel: { color: colors.textSecondary, fontSize: 12, fontFamily: typography.mono },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: 12, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
