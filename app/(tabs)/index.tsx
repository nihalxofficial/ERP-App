import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  Boxes,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
  Wallet,
} from "lucide-react-native";
import { colors, labelize, spacing, toneForStatus, toneStyles, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import {
  formatDateTime,
  formatMoney,
  formatNumber,
  getErrorMessage,
} from "@/lib/format";
import type { DashboardData } from "@/lib/types";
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
  SectionTitle,
} from "@/components/ui";
import { AppHeader } from "@/components/AppHeader";
import { StatTile } from "@/components/StatTile";
import { GroupedBarChart } from "@/components/Charts";

const RANGES = [
  { value: "today", label: "Today" },
  { value: "7days", label: "7D" },
  { value: "30days", label: "30D" },
  { value: "6months", label: "6M" },
  { value: "1year", label: "1Y" },
  { value: "all", label: "All" },
];

function metricTone(tone?: string | null) {
  const value = (tone || "").toLowerCase();
  if (["success", "positive", "emerald", "good"].includes(value)) return "success" as const;
  if (["danger", "negative", "rose", "bad"].includes(value)) return "danger" as const;
  if (["warning", "amber", "warn"].includes(value)) return "warning" as const;
  if (["info", "sky", "primary", "indigo"].includes(value)) return "info" as const;
  return "neutral" as const;
}

function SalesBars({
  series,
  symbol,
}: {
  series: Array<{ label: string; amount: number }>;
  symbol: string;
}) {
  const points = series.slice(-10);
  if (points.length === 0) {
    return <Text style={styles.muted}>No sales data for this period.</Text>;
  }
  const values = points.map((point) => Number(point.amount) || 0);
  const total = values.reduce((sum, value) => sum + value, 0);

  return (
    <View style={styles.chartWrap}>
      <View style={styles.chartSummary}>
        <Text style={styles.chartValue}>{formatMoney(total, symbol)}</Text>
        <Text style={styles.chartCaption}>Total in selected period</Text>
      </View>
      <GroupedBarChart
        labels={points.map((point) => point.label)}
        series={[{ name: "Sales", color: "#6366f1", values }]}
        formatValue={(value) => formatMoney(value, symbol)}
      />
    </View>
  );
}

export default function DashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [range, setRange] = useState("30days");
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await apiRequest<DashboardData>(
          `/dashboard?range=${range}&wooRange=${range}`,
        );
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load the dashboard."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [range],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  const symbol = data?.currencySymbol || "৳";
  const rangeLabel = RANGES.find((item) => item.value === range)?.label || range;
  const salesSeries = useMemo(() => {
    const sales = data?.sales;
    if (!sales) return [];
    if (["today", "7days", "30days"].includes(range)) {
      return sales.daily || sales.weekly || sales.monthly || [];
    }
    return sales.monthly || sales.weekly || sales.daily || [];
  }, [data, range]);

  if (loading && !data) {
    return (
      <Screen>
        <AppHeader title="Dashboard" subtitle={user ? `Signed in as ${user.name}` : undefined} />
        <LoadingState label="Loading dashboard…" />
      </Screen>
    );
  }

  if (error && !data) {
    return (
      <Screen>
        <AppHeader title="Dashboard" />
        <ErrorState message={error} onRetry={() => void load("initial")} />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <AppHeader
        title="Dashboard"
        subtitle={data?.generatedAt ? `Updated ${formatDateTime(data.generatedAt)}` : "Store overview"}
      />

      <Card style={styles.statusBanner}>
        <View style={styles.statusLeft}>
          <View style={styles.liveDot} />
          <View style={styles.flex}>
            <Text style={styles.statusTitle}>Live store data</Text>
            <Text style={styles.statusMeta}>
              WooCommerce orders · {rangeLabel} · refreshed from backend
            </Text>
          </View>
        </View>
        <Button
          label="Refresh"
          variant="secondary"
          size="sm"
          icon={RefreshCw}
          onPress={() => void load("refresh")}
        />
      </Card>

      <ChipRow>
        {RANGES.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            active={range === option.value}
            onPress={() => setRange(option.value)}
          />
        ))}
      </ChipRow>

      {error ? (
        <View style={styles.inlineError}>
          <Text style={styles.inlineErrorText}>{error}</Text>
        </View>
      ) : null}

      {data?.warnings && data.warnings.length > 0 ? (
        <View style={styles.warningBox}>
          {data.warnings.map((warning, index) => (
            <Text key={index} style={styles.warningText}>
              {warning}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle
          title="WooCommerce Overview"
          subtitle="All-time order pipeline"
          icon={ShoppingBag}
          tone="primary"
        />
        <View style={styles.tileGrid}>
          {(data?.orderOverview || []).map((metric, index) => (
            <StatTile
              key={`${metric.label}-${index}`}
              label={metric.label}
              value={formatNumber(metric.value)}
              note={metric.note}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <SectionTitle
          title="Store Activity"
          subtitle="Revenue, profit and receivable"
          icon={Wallet}
          tone="success"
        />
        <View style={styles.tileGrid}>
          {(data?.financial || []).map((metric, index) => (
            <StatTile
              key={`${metric.label}-${index}`}
              label={metric.label}
              value={formatMoney(metric.amount, symbol)}
              note={metric.subtitle || metric.note}
            />
          ))}
        </View>
      </View>

      <Card style={styles.chartCard}>
        <SectionTitle
          title="Sales Trend"
          subtitle={`${rangeLabel} · amount over time`}
          icon={BarChart3}
          tone="violet"
        />
        <SalesBars series={salesSeries} symbol={symbol} />
      </Card>

      <View style={styles.section}>
        <SectionTitle
          title="Stock Health"
          subtitle="Current catalog"
          icon={Boxes}
          tone="warning"
        />
        <View style={styles.tileGrid}>
          <StatTile
            label="Total products"
            value={formatNumber(data?.stockHealth?.totalProducts ?? 0)}
          />
          <StatTile
            label="Low stock"
            value={formatNumber(data?.stockHealth?.lowStock ?? 0)}
            note="Needs attention"
          />
          <StatTile
            label="Out of stock"
            value={formatNumber(data?.stockHealth?.outOfStock ?? 0)}
            note="Unavailable for sale"
          />
        </View>
        {(() => {
          const total = data?.stockHealth?.totalProducts ?? 0;
          const low = data?.stockHealth?.lowStock ?? 0;
          const out = data?.stockHealth?.outOfStock ?? 0;
          const healthy = Math.max(0, total - low - out);
          if (total <= 0) return null;
          const pct = (value: number) => `${Math.round((value / total) * 100)}%`;
          return (
            <Card style={styles.stockChartCard}>
              <View style={styles.stockBar}>
                <View style={[styles.stockSegment, { width: pct(healthy) as `${number}%`, backgroundColor: "#10b981" }]} />
                <View style={[styles.stockSegment, { width: pct(low) as `${number}%`, backgroundColor: "#f59e0b" }]} />
                <View style={[styles.stockSegment, { width: pct(out) as `${number}%`, backgroundColor: "#f43f5e" }]} />
              </View>
              <View style={styles.stockLegend}>
                <StockLegend color="#10b981" label="Healthy" value={healthy} />
                <StockLegend color="#f59e0b" label="Low" value={low} />
                <StockLegend color="#f43f5e" label="Out" value={out} />
              </View>
            </Card>
          );
        })()}
      </View>

      {data?.steadfastMetrics && data.steadfastMetrics.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle
            title="SteadFast Overview"
            subtitle="All stores (shared)"
            icon={Truck}
            tone="courier"
          />
          <View style={styles.tileGrid}>
            {data.steadfastMetrics.slice(0, 8).map((metric, index) => (
              <StatTile
                key={`${metric.label}-${index}`}
                label={metric.label}
                value={formatNumber(metric.value)}
                note={metric.subtitle || metric.note}
              />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle
          title="Recent Orders"
          subtitle={`${rangeLabel} · newest first`}
          icon={ShoppingBag}
          tone="primary"
          action={
            <Pressable
              onPress={() => router.push("/(tabs)/orders")}
              accessibilityRole="button"
              style={styles.linkRow}
            >
              <Text style={styles.linkText}>View all</Text>
              <ArrowUpRight size={14} color={colors.primary} strokeWidth={1.5} />
            </Pressable>
          }
        />
        <Card style={styles.listCard}>
          {(data?.recentOrders || []).length === 0 ? (
            <EmptyState
              title="No orders in this range"
              description="Try a wider WooCommerce range."
            />
          ) : (
            (data?.recentOrders || []).map((order, index) => {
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
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      #{order.number} · {order.customer}
                    </Text>
                    <Text style={styles.rowMeta} numberOfLines={1}>
                      {order.dateLabel || (order.date ? formatDateTime(order.date) : "—")}
                    </Text>
                  </View>
                  <View style={styles.rowRight}>
                    <Text style={styles.rowAmount}>{formatMoney(order.total, symbol)}</Text>
                    <Badge label={labelize(order.status)} tone={tone} />
                  </View>
                </Pressable>
              );
            })
          )}
        </Card>
      </View>

      {data?.topProducts && data.topProducts.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle
            title="Top Products"
            subtitle="By quantity sold"
            icon={Package}
            tone="violet"
          />
          <Card style={styles.listCard}>
            {data.topProducts.slice(0, 6).map((product, index) => (
              <View
                key={product.id}
                style={[styles.productRow, index > 0 && styles.rowBorder]}
              >
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {product.name}
                  </Text>
                  <Text style={styles.rowMeta}>{formatNumber(product.quantity)} pcs</Text>
                </View>
                <Text style={styles.rowAmount}>{formatMoney(product.revenue, symbol)}</Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {data?.todayReminders && data.todayReminders.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle
            title="Today’s Reminders"
            subtitle="Exchange and reschedule follow-ups"
            icon={Bell}
            tone="warning"
          />
          <Card style={styles.listCard}>
            {data.todayReminders.map((reminder, index) => {
              const tone = toneForStatus(reminder.status);
              return (
                <View
                  key={reminder.id}
                  style={[styles.orderRow, index > 0 && styles.rowBorder]}
                >
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle}>
                      {labelize(reminder.type)}
                      {reminder.referenceId ? ` · ${reminder.referenceId}` : ""}
                    </Text>
                    <Text style={styles.rowMeta} numberOfLines={2}>
                      {reminder.note || formatDateTime(reminder.dueAt)}
                    </Text>
                  </View>
                  <Badge label={labelize(reminder.status || "pending")} tone={tone} />
                </View>
              );
            })}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

function StockLegend({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <View style={styles.stockLegendItem}>
      <View style={[styles.stockLegendDot, { backgroundColor: color }]} />
      <Text style={styles.meta}>{label}</Text>
      <Text style={styles.stockLegendValue}>{formatNumber(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  meta: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: typography.body,
  },
  section: { gap: spacing.md },
  tileGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  statusBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: 18,
  },
  statusLeft: { flexDirection: "row", alignItems: "center", gap: spacing.md, flex: 1 },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.success,
  },
  statusTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
    fontFamily: typography.bold,
  },
  statusMeta: {
    color: colors.textMuted,
    fontSize: 10.5,
    marginTop: 2,
    fontFamily: typography.body,
  },
  stockChartCard: { gap: spacing.md, paddingVertical: spacing.md },
  stockBar: {
    flexDirection: "row",
    height: 10,
    borderRadius: 5,
    overflow: "hidden",
    backgroundColor: colors.borderSoft,
  },
  stockSegment: { height: 10 },
  stockLegend: { flexDirection: "row", flexWrap: "wrap", gap: spacing.lg },
  stockLegendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  stockLegendDot: { width: 8, height: 8, borderRadius: 4 },
  stockLegendValue: {
    color: colors.text,
    fontSize: 11,
    fontWeight: "700",
    fontFamily: typography.bold,
    fontVariant: ["tabular-nums"],
  },
  muted: { color: colors.textMuted, fontSize: 12, fontFamily: typography.body },
  chartCard: { gap: spacing.md },
  chartWrap: { gap: spacing.md },
  chartSummary: { gap: 2 },
  chartValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "600",
    fontFamily: typography.medium,
    fontVariant: ["tabular-nums"],
  },
  chartCaption: { color: colors.textMuted, fontSize: 11, fontFamily: typography.body },
  barsRow: {
    height: 120,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    paddingTop: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  barColumn: { flex: 1, justifyContent: "flex-end", alignItems: "center" },
  bar: { width: "100%", maxWidth: 28, borderRadius: 4 },
  chartLabels: { flexDirection: "row", justifyContent: "space-between" },
  chartLabel: {
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: typography.mono,
  },
  listCard: { padding: 0, overflow: "hidden" },
  orderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  rowTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "500",
    fontFamily: typography.medium,
  },
  rowMeta: {
    color: colors.textMuted,
    fontSize: 11,
    marginTop: 2,
    fontFamily: typography.body,
  },
  rowRight: { alignItems: "flex-end", gap: 4 },
  rowAmount: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.medium,
    fontVariant: ["tabular-nums"],
  },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  linkText: {
    color: colors.primary,
    fontSize: 12,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  inlineError: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecdd3",
    borderRadius: 12,
    padding: spacing.md,
  },
  inlineErrorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
  warningBox: {
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 12,
    padding: spacing.md,
    gap: 4,
  },
  warningText: { color: colors.warning, fontSize: 12, fontFamily: typography.body },
});
