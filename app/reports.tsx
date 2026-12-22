import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { BarChart3, Download, RefreshCw } from "lucide-react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { exportCsv } from "@/lib/export-csv";
import { useAuth } from "@/lib/app-context";
import { formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { ReportsData } from "@/lib/types";
import {
  BackHeader,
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
import { StatTile } from "@/components/StatTile";
import { GroupedBarChart } from "@/components/Charts";

const RANGES = [
  { value: "7days", label: "7D" },
  { value: "30days", label: "30D" },
  { value: "6months", label: "6M" },
  { value: "1year", label: "12M" },
];
const SALES_TABS = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
] as const;
type SalesTab = (typeof SALES_TABS)[number]["value"];

export default function ReportsScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [range, setRange] = useState("30days");
  const [salesTab, setSalesTab] = useState<SalesTab>("daily");
  const [data, setData] = useState<ReportsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("reports.view")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await apiRequest<ReportsData>(`/reports?range=${range}`);
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load reports."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [can, range],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  if (!can("reports.view")) {
    return (
      <Screen>
        <BackHeader title="Reports" onBack={() => router.back()} />
        <Card><EmptyState title="Reports access required" /></Card>
      </Screen>
    );
  }

  const symbol = data?.currencySymbol || "৳";
  const courier = data?.courierStats || {};
  const operations = data?.operationStats || {};
  const seriesRaw = (data?.sales?.[salesTab] || []).slice(-10);
  const labels = seriesRaw.map((point) => point.label);
  const values = seriesRaw.map((point) => {
    const record = point as unknown as Record<string, number | undefined>;
    return Number(record.amount ?? record.sales ?? record.value ?? record.orders ?? 0) || 0;
  });

  const exportReport = () => {
    if (!data) return;
    const rows: Array<Array<string | number>> = [
      ["Summary", "Total sales", data.totalSales],
      ["Summary", "Total orders", data.totalOrders],
      ["Summary", "Average order", data.totalOrders ? data.totalSales / data.totalOrders : 0],
      ["Courier", "Delivered", courier.delivered ?? 0],
      ["Courier", "Partial", courier.partial ?? 0],
      ["Courier", "Cancelled", courier.cancelled ?? 0],
      ["Courier", "Pending", courier.pending ?? 0],
      ["Courier", "Success rate", courier.successRate ?? ""],
      ["Courier", "Cancel ratio", courier.cancelRate ?? ""],
      ["Operations", "Exchanges", operations.exchangeCount ?? 0],
      ["Operations", "Reschedules", operations.rescheduleCount ?? 0],
      ["Operations", "Received parcels", operations.receivedCount ?? 0],
      ["Operations", "Return charges", operations.returnChargeTotal ?? 0],
      ["Operations", "Barcode return ratio", operations.barcodeReturnRatio ?? ""],
    ];
    for (const product of data.topProducts || []) {
      rows.push(["Top product", product.name, `${product.quantity} pcs · ${product.revenue}`]);
    }
    for (const customer of data.topCustomers || []) {
      rows.push(["Top customer", customer.name || customer.phone || "Customer", `${customer.orders ?? 0} orders · ${customer.totalSpent ?? customer.revenue ?? 0}`]);
    }
    for (const employee of data.employeePerformance || []) {
      rows.push(["Employee performance", employee.name, `${employee.completed}/${employee.assigned}`]);
    }
    void exportCsv(`reports-${range}`, ["Section", "Label", "Value"], rows);
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title="Reports"
        subtitle={data?.rangeLabel ? `${data.rangeLabel} · sales, delivery and operations` : "Sales, delivery and operations"}
        onBack={() => router.back()}
        right={
          <View style={styles.headerActions}>
            <Button label="Export" size="sm" variant="secondary" icon={Download} onPress={exportReport} disabled={!data} />
            <Button label="Refresh" size="sm" variant="secondary" icon={RefreshCw} onPress={() => void load("refresh")} />
          </View>
        }
      />
      <ChipRow>
        {RANGES.map((option) => (
          <Chip key={option.value} label={option.label} active={range === option.value} onPress={() => setRange(option.value)} />
        ))}
      </ChipRow>

      {loading && !data ? <LoadingState label="Loading reports…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {error && data ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}

      {data ? (
        <>
          <View style={styles.statsRow}>
            <StatTile label="Total sales" value={formatMoney(data.totalSales, symbol)} />
            <StatTile label="Total orders" value={formatNumber(data.totalOrders)} />
            <StatTile label="Average order" value={formatMoney(data.totalOrders ? data.totalSales / data.totalOrders : 0, symbol)} />
            <StatTile label="Delivered" value={formatNumber(courier.delivered ?? 0)} />
            <StatTile label="Partial" value={formatNumber(courier.partial ?? 0)} />
            <StatTile label="Cancelled" value={formatNumber(courier.cancelled ?? 0)} />
            <StatTile label="Success rate" value={courier.successRate != null ? `${Math.round(courier.successRate)}%` : "—"} />
            <StatTile label="Cancel ratio" value={courier.cancelRate != null ? `${Math.round(courier.cancelRate)}%` : "—"} />
            <StatTile label="Return requests" value={formatNumber(courier.returnRequestsCount ?? 0)} />
            <StatTile label="Received parcels" value={formatNumber(operations.receivedCount ?? 0)} />
          </View>

          <Card style={styles.chartCard}>
            <SectionTitle title="Sales analytics" subtitle={data.salesNote || "Sales trend by period"} icon={BarChart3} tone="primary" />
            <ChipRow>
              {SALES_TABS.map((tab) => (
                <Chip key={tab.value} label={tab.label} active={salesTab === tab.value} onPress={() => setSalesTab(tab.value)} />
              ))}
            </ChipRow>
            {values.length > 0 ? (
              <GroupedBarChart labels={labels} series={[{ name: "Sales", color: "#6366f1", values }]} formatValue={(value) => formatMoney(value, symbol)} />
            ) : (
              <Text style={styles.meta}>{data.salesNote || "No sales data for this range."}</Text>
            )}
          </Card>

          <Card style={styles.card}>
            <SectionTitle title="Delivery performance" subtitle={data.deliveryNote || "Courier outcomes"} />
            {[
              { label: "Delivered", value: courier.delivered ?? 0, color: "#10b981" },
              { label: "Partial delivered", value: courier.partial ?? 0, color: "#f59e0b" },
              { label: "Cancelled", value: courier.cancelled ?? 0, color: "#f43f5e" },
              { label: "Pending", value: courier.pending ?? 0, color: "#38bdf8" },
            ].map((entry) => {
              const total = Math.max(1, courier.total ?? 0);
              const pct = Math.min(100, Math.round((entry.value / total) * 100));
              return (
                <View key={entry.label} style={styles.barRow}>
                  <View style={styles.barHeader}>
                    <Text style={styles.meta}>{entry.label}</Text>
                    <Text style={styles.barValue}>{formatNumber(entry.value)} · {pct}%</Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${pct}%`, backgroundColor: entry.color }]} />
                  </View>
                </View>
              );
            })}
          </Card>

          <Card style={styles.card}>
            <SectionTitle title="Operations" subtitle="Exchange, reschedule and returns" />
            <View style={styles.opsRow}>
              <OpsTile label="Exchanges" value={operations.exchangeCount ?? 0} color="#6366f1" />
              <OpsTile label="Reschedules" value={operations.rescheduleCount ?? 0} color="#f59e0b" />
              <OpsTile label="Received" value={operations.receivedCount ?? 0} color="#38bdf8" />
              <OpsTile label="Return charges" value={operations.returnChargeTotal ?? 0} color="#f43f5e" money symbol={symbol} />
            </View>
            <Text style={styles.meta}>
              Barcode return ratio: {operations.barcodeReturnRatio != null ? `${Math.round(operations.barcodeReturnRatio * 100)}%` : "—"}
            </Text>
          </Card>

          <Card style={styles.card}>
            <SectionTitle title="Top products" />
            {(data.topProducts || []).length === 0 ? <Text style={styles.meta}>No product sales in this range.</Text> : null}
            {(data.topProducts || []).slice(0, 8).map((product, index) => (
              <View key={`${product.name}-${index}`} style={[styles.row, index > 0 && styles.borderTop]}>
                <Text style={styles.rowTitle} numberOfLines={1}>{product.name}</Text>
                <Text style={styles.meta}>{formatNumber(product.quantity)} pcs · {formatMoney(product.revenue, symbol)}</Text>
              </View>
            ))}
          </Card>

          <Card style={styles.card}>
            <SectionTitle title="Top customers" />
            {(data.topCustomers || []).length === 0 ? <Text style={styles.meta}>No customer data in this range.</Text> : null}
            {(data.topCustomers || []).slice(0, 8).map((customer, index) => (
              <View key={`${customer.name}-${index}`} style={[styles.row, index > 0 && styles.borderTop]}>
                <Text style={styles.rowTitle} numberOfLines={1}>{customer.name || customer.phone || "Customer"}</Text>
                <Text style={styles.meta}>
                  {formatNumber(customer.orders ?? 0)} orders · {formatMoney(customer.totalSpent ?? customer.revenue ?? 0, symbol)}
                </Text>
              </View>
            ))}
          </Card>

          <Card style={styles.card}>
            <SectionTitle title="Employee performance" />
            {(data.employeePerformance || []).length === 0 ? <Text style={styles.meta}>No assignments in this range.</Text> : null}
            {(data.employeePerformance || []).map((employee, index) => (
              <View key={`${employee.name}-${index}`} style={[styles.row, index > 0 && styles.borderTop]}>
                <Text style={styles.rowTitle} numberOfLines={1}>{employee.name}</Text>
                <Text style={[styles.meta, { color: colors.success }]}>
                  {formatNumber(employee.completed)} / {formatNumber(employee.assigned)} completed
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function OpsTile({ label, value, color, money = false, symbol = "৳" }: { label: string; value: number; color: string; money?: boolean; symbol?: string }) {
  return (
    <View style={styles.opsTile}>
      <View style={[styles.opsDot, { backgroundColor: color }]} />
      <Text style={styles.opsLabel} numberOfLines={1}>{label}</Text>
      <Text style={styles.opsValue} numberOfLines={1} adjustsFontSizeToFit>
        {money ? formatMoney(value, symbol) : formatNumber(value)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  chartCard: { gap: spacing.md },
  card: { gap: spacing.md },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md, paddingVertical: 6 },
  borderTop: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  rowTitle: { color: colors.text, fontSize: 12.5, fontWeight: "600", fontFamily: typography.medium, flex: 1 },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  barRow: { gap: 4 },
  barHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  barValue: { color: colors.textSecondary, fontSize: 11, fontWeight: "600", fontFamily: typography.medium },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.borderSoft, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  opsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  opsTile: {
    flexGrow: 1,
    flexBasis: 140,
    minWidth: 130,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    gap: 4,
  },
  opsDot: { width: 8, height: 8, borderRadius: 4 },
  opsLabel: { color: colors.textMuted, fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8, fontFamily: typography.bold },
  opsValue: { color: colors.text, fontSize: 18, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: 12, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
