import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { RefreshCw } from "lucide-react-native";
import { colors, labelize, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { formatDateTime, formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { OrdersResponse } from "@/lib/types";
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

const STATUSES = [
  { value: "any", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "on-hold", label: "On hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "refunded", label: "Refunded" },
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
  const showInitialLoading = loading && !data;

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
            ? `${formatNumber(data.totalResults)} orders · page ${data.page} of ${Math.max(1, data.totalPages)}`
            : undefined
        }
        action={
          <Button
            label="Refresh"
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            onPress={() => void load(page, "refresh")}
          />
        }
      />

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
                onPress={() => router.push(`/order/${order.id}`)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.orderRow,
                  index > 0 && styles.rowBorder,
                  pressed && { backgroundColor: colors.surfacePressed },
                ]}
              >
                <View style={styles.rowTop}>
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
});
