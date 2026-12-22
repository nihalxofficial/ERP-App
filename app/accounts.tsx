import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { BarChart3, ReceiptText, Wallet } from "lucide-react-native";
import { colors, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { AccountsData } from "@/lib/types";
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
  { value: "90days", label: "90D" },
  { value: "6months", label: "6M" },
  { value: "1year", label: "1Y" },
];

export default function AccountsScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [range, setRange] = useState("30days");
  const [data, setData] = useState<AccountsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("accounts.view")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await apiRequest<AccountsData>(`/accounts?range=${range}&page=1`);
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load accounts."));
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

  if (!can("accounts.view")) {
    return (
      <Screen>
        <BackHeader title="Accounts" onBack={() => router.back()} />
        <Card><EmptyState title="Accounts access required" /></Card>
      </Screen>
    );
  }

  const symbol = data?.currencySymbol || "৳";
  const monthly = (data?.monthly || []).slice(-8);
  const labels = monthly.map((entry) => entry.label);
  const series = [
    { name: "Revenue", color: "#6366f1", values: monthly.map((entry) => entry.revenue) },
    { name: "Profit", color: "#10b981", values: monthly.map((entry) => entry.profit) },
  ];

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title="Accounts overview"
        subtitle="WooCommerce revenue, COGS profit and SteadFast settlement position"
        onBack={() => router.back()}
        right={
          <Button label="Expenses" size="sm" variant="secondary" icon={ReceiptText} onPress={() => router.push("/accounts-expenses")} />
        }
      />

      <ChipRow>
        {RANGES.map((option) => (
          <Chip key={option.value} label={option.label} active={range === option.value} onPress={() => setRange(option.value)} />
        ))}
      </ChipRow>

      {loading && !data ? <LoadingState label="Loading accounts…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {error && data ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
      {data?.warnings?.map((warning, index) => (
        <View key={index} style={styles.warningBox}><Text style={styles.warningText}>{warning}</Text></View>
      ))}

      {data ? (
        <>
          <View style={styles.statsRow}>
            <StatTile label="Order revenue" value={formatMoney(data.revenue, symbol)} />
            <StatTile label="Orders" value={formatNumber(data.orders)} />
            <StatTile label="Average order" value={formatMoney(data.averageOrderValue, symbol)} />
            <StatTile label="Gross profit" value={formatMoney(data.grossProfit, symbol)} note={data.coverage != null ? `${Math.round(data.coverage * 100)}% COGS coverage` : undefined} />
            <StatTile label="Net profit" value={formatMoney(data.netProfit, symbol)} />
            <StatTile label="Expenses" value={formatMoney(data.expensesTotal, symbol)} note={data.returnCharges ? `Includes ${formatMoney(data.returnCharges, symbol)} return charges` : undefined} />
            <StatTile label="COD in transit" value={formatMoney(data.codInTransit ?? 0, symbol)} />
            <StatTile label="SteadFast balance" value={formatMoney(data.balance, symbol)} />
            <StatTile label="Payouts received" value={formatMoney(data.payoutReceived ?? 0, symbol)} />
            <StatTile label="Receivable" value={formatMoney(data.receivable ?? 0, symbol)} />
          </View>

          <Card style={styles.chartCard}>
            <SectionTitle title="Monthly performance" subtitle={`${data.range?.label || range} · revenue vs profit`} icon={BarChart3} tone="primary" />
            {monthly.length > 0 ? (
              <GroupedBarChart labels={labels} series={series} formatValue={(value) => formatMoney(value, symbol)} />
            ) : (
              <Text style={styles.meta}>No monthly data for this range.</Text>
            )}
          </Card>

          {monthly.length > 0 ? (
            <Card style={styles.card}>
              <SectionTitle title="Monthly breakdown" />
              {monthly.map((entry, index) => (
                <View key={entry.key} style={[styles.row, index > 0 && styles.borderTop]}>
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle}>{entry.label}</Text>
                    <Text style={styles.meta}>{entry.orders} orders</Text>
                  </View>
                  <View style={styles.rightCol}>
                    <Text style={styles.amount}>{formatMoney(entry.revenue, symbol)}</Text>
                    <Text style={[styles.meta, { color: entry.profit >= 0 ? colors.success : colors.danger }]}>
                      Profit {formatMoney(entry.profit, symbol)}
                    </Text>
                  </View>
                </View>
              ))}
            </Card>
          ) : null}

          {data.productRows && data.productRows.length > 0 ? (
            <Card style={styles.card}>
              <SectionTitle title="Product profitability" subtitle="Revenue, cost and profit by product" />
              {data.productRows.slice(0, 10).map((row, index) => (
                <View key={`${row.productId}-${index}`} style={[styles.row, index > 0 && styles.borderTop]}>
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle} numberOfLines={1}>{row.name}</Text>
                    <Text style={styles.meta}>{formatNumber(row.quantity)} pcs · Revenue {formatMoney(row.revenue, symbol)}</Text>
                  </View>
                  <View style={styles.rightCol}>
                    {row.costKnown === false || row.profit == null ? (
                      <Text style={styles.meta}>Cost missing</Text>
                    ) : (
                      <Text style={[styles.amount, { color: row.profit >= 0 ? colors.success : colors.danger }]}>
                        {formatMoney(row.profit, symbol)}
                      </Text>
                    )}
                  </View>
                </View>
              ))}
            </Card>
          ) : null}

          <View style={styles.linkRow}>
            <Button label="Expense entries" variant="secondary" icon={ReceiptText} onPress={() => router.push("/accounts-expenses")} style={styles.flex} />
            <Button label="Settlements" variant="secondary" icon={Wallet} onPress={() => router.push("/accounts-settlements")} style={styles.flex} />
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  chartCard: { gap: spacing.md },
  card: { gap: spacing.sm },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  borderTop: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  rowTitle: { color: colors.text, fontSize: 12.5, fontWeight: "600", fontFamily: typography.medium },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  rightCol: { alignItems: "flex-end", gap: 2 },
  amount: { color: colors.text, fontSize: 12.5, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
  linkRow: { flexDirection: "row", gap: spacing.md },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: 12, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
  warningBox: { backgroundColor: colors.warningSoft, borderWidth: 1, borderColor: "#fde68a", borderRadius: 12, padding: spacing.md },
  warningText: { color: colors.warning, fontSize: 12, fontFamily: typography.body },
});
