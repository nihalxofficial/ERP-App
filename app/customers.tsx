import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Download, RefreshCw, Users } from "lucide-react-native";
import { colors, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { exportCsv } from "@/lib/export-csv";
import { useAuth } from "@/lib/app-context";
import { formatDate, formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { CustomersResponse } from "@/lib/types";
import {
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
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CustomersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
              onPress={() => router.push(`/customer/${encodeURIComponent(customer.id)}`)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.cardPress, pressed && { opacity: 0.86 }]}
            >
              <Card style={styles.customerCard}>
                <View style={styles.rowTop}>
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
