import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { CreditCard, Download } from "lucide-react-native";
import { colors, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { exportCsv } from "@/lib/export-csv";
import { useAuth } from "@/lib/app-context";
import { formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { AccountsData, PaymentDetail } from "@/lib/types";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  Dialog,
  EmptyState,
  ErrorState,
  InfoRow,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";
import { StatTile } from "@/components/StatTile";

const RANGES = [
  { value: "7days", label: "7D" },
  { value: "30days", label: "30D" },
  { value: "90days", label: "90D" },
  { value: "6months", label: "6M" },
  { value: "1year", label: "1Y" },
];

export default function SettlementsScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [range, setRange] = useState("30days");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AccountsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentDetail | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);

  const load = useCallback(
    async (targetPage: number, mode: "initial" | "refresh" = "initial") => {
      if (!can("accounts.view")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await apiRequest<AccountsData>(`/accounts?range=${range}&page=${targetPage}`);
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load settlements."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [can, range],
  );

  useEffect(() => {
    void load(page);
  }, [load, page]);

  const openPayment = async (id: string | number) => {
    setPaymentId(String(id));
    setPayment(null);
    setPaymentLoading(true);
    try {
      const detail = await apiRequest<PaymentDetail>(`/accounts/payments/${id}`);
      setPayment(detail);
    } catch (err) {
      showError(err);
    } finally {
      setPaymentLoading(false);
    }
  };

  function showError(err: unknown) {
    setError(getErrorMessage(err, "Could not load payment details."));
  }

  if (!can("accounts.view")) {
    return (
      <Screen>
        <BackHeader title="Settlements" onBack={() => router.back()} />
        <Card><EmptyState title="Accounts access required" /></Card>
      </Screen>
    );
  }

  const symbol = data?.currencySymbol || "৳";
  const payouts = data?.payouts || [];
  const totalPages = Math.max(1, data?.totalPages || 1);
  const exportPayouts = () => {
    void exportCsv(
      `settlements-${range}`,
      ["Payment ID", "Date", "Method", "Parcels", "Amount"],
      payouts.map((payout) => [
        payout.id,
        payout.dateLabel || "",
        payout.method || "",
        payout.parcels ?? "",
        payout.amount,
      ]),
    );
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(page, "refresh")}>
      <BackHeader
        title="Settlements"
        subtitle="SteadFast balance, COD in transit and payouts"
        onBack={() => router.back()}
      />
      <ChipRow>
        {RANGES.map((option) => (
          <Chip key={option.value} label={option.label} active={range === option.value} onPress={() => { setRange(option.value); setPage(1); }} />
        ))}
      </ChipRow>

      {loading && !data ? <LoadingState label="Loading settlements…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load(page)} /> : null}

      {data ? (
        <View style={styles.statsRow}>
          <StatTile label="SteadFast balance" value={formatMoney(data.balance, symbol)} />
          <StatTile label="COD in transit" value={formatMoney(data.codInTransit ?? 0, symbol)} />
          <StatTile label="Payouts received" value={formatMoney(data.payoutReceived ?? 0, symbol)} />
          <StatTile label="Payout count" value={formatNumber(data.payouts?.length ?? 0)} />
        </View>
      ) : null}

      <SectionTitle
        title="Payouts"
        subtitle="Settlements from SteadFast, not courier charges"
        icon={CreditCard}
        tone="primary"
        action={<Button label="Export" size="sm" variant="secondary" icon={Download} onPress={exportPayouts} disabled={payouts.length === 0} />}
      />
      {data && payouts.length === 0 ? (
        <Card><EmptyState title="No payouts in this range" /></Card>
      ) : null}

      {payouts.length > 0 ? (
        <Card style={styles.listCard}>
          {payouts.map((payout, index) => (
            <Pressable
              key={payout.id}
              onPress={() => void openPayment(payout.id)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, index > 0 && styles.borderTop, pressed && { backgroundColor: colors.surfacePressed }]}
            >
              <View style={styles.flex}>
                <Text style={styles.title} numberOfLines={1}>Payment #{payout.id}</Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {payout.dateLabel || "—"}{payout.method ? ` · ${payout.method}` : ""}{payout.parcels != null ? ` · ${payout.parcels} parcels` : ""}
                </Text>
              </View>
              <Text style={styles.amount}>{formatMoney(payout.amount, symbol)}</Text>
            </Pressable>
          ))}
        </Card>
      ) : null}

      {totalPages > 1 ? (
        <View style={styles.pagination}>
          <Button label="Previous" variant="secondary" size="sm" disabled={page <= 1 || loading} onPress={() => setPage((p) => Math.max(1, p - 1))} />
          <Text style={styles.pageLabel}>{page} / {totalPages}</Text>
          <Button label="Next" variant="secondary" size="sm" disabled={page >= totalPages || loading} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}

      <Dialog
        visible={Boolean(paymentId)}
        title={`Payment #${paymentId || ""}`}
        description={
          payment
            ? `${payment.dateLabel || "—"} · ${payment.method || "—"} · ${formatMoney(payment.amount, symbol)}`
            : "Loading payment details…"
        }
        onClose={() => setPaymentId(null)}
      >
        {paymentLoading ? <LoadingState label="Loading payment…" /> : null}
        {payment ? (
          <>
            <InfoRow label="Status" value={payment.status || "—"} />
            {(payment.parcels || []).length === 0 ? (
              <Text style={styles.meta}>No parcels linked to this payment.</Text>
            ) : (
              (payment.parcels || []).map((parcel, index) => (
                <View key={index} style={styles.parcelRow}>
                  <View style={styles.flex}>
                    <Text style={styles.title} numberOfLines={1}>{parcel.consignmentId || parcel.invoice || "—"}</Text>
                    <Text style={styles.meta} numberOfLines={1}>
                      {[parcel.invoice ? `Invoice ${parcel.invoice}` : "", parcel.trackingCode].filter(Boolean).join(" · ") || "—"}
                    </Text>
                  </View>
                  <View style={styles.rightCol}>
                    <Text style={styles.amount}>{formatMoney(parcel.amount ?? 0, symbol)}</Text>
                    <Badge label={parcel.status || "—"} tone={toneForStatus(parcel.status)} />
                  </View>
                </View>
              ))
            )}
          </>
        ) : null}
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  listCard: { padding: 0, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  borderTop: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  title: { color: colors.text, fontSize: 12.5, fontWeight: "600", fontFamily: typography.medium },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  amount: { color: colors.text, fontSize: 12.5, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
  rightCol: { alignItems: "flex-end", gap: 4 },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  pageLabel: { color: colors.textSecondary, fontSize: 12, fontFamily: typography.mono },
  parcelRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
});
