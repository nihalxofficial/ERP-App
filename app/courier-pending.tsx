import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { RefreshCw, Truck } from "lucide-react-native";
import { colors, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { CourierResponse } from "@/lib/types";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";

export default function CourierPendingScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [data, setData] = useState<CourierResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("courier.view")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await apiRequest<CourierResponse>("/courier?filter=pending&range=all&page=1");
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load pending parcels."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [can],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  if (!can("courier.view")) {
    return (
      <Screen>
        <BackHeader title="Courier pending" onBack={() => router.back()} />
        <Card><EmptyState title="Courier access required" /></Card>
      </Screen>
    );
  }

  const symbol = data?.currencySymbol || "৳";
  const bookings = data?.bookings || [];

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title="Courier pending"
        subtitle="Approved parcels with the rider, not yet delivered"
        onBack={() => router.back()}
        right={<Button label="Refresh" size="sm" variant="secondary" icon={RefreshCw} onPress={() => void load("refresh")} />}
      />
      <SectionTitle title="Pending parcels" subtitle={`${formatNumber(bookings.length)} parcels`} icon={Truck} tone="courier" />
      {loading && !data ? <LoadingState label="Loading pending parcels…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {error && data ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
      {data && bookings.length === 0 && !loading ? (
        <Card><EmptyState title="No pending parcels" description="Parcels approved with a rider appear here." /></Card>
      ) : null}
      {bookings.length > 0 ? (
        <Card style={styles.listCard}>
          {bookings.map((booking, index) => (
            <Pressable
              key={`${booking.consignmentId}-${index}`}
              onPress={() => router.push(`/courier-track?mode=cid&q=${encodeURIComponent(booking.consignmentId)}`)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.row, index > 0 && styles.borderTop, pressed && { backgroundColor: colors.surfacePressed }]}
            >
              <View style={styles.rowTop}>
                <Text style={styles.title} numberOfLines={1}>{booking.recipientName || "—"} · {booking.invoice || "—"}</Text>
                <Badge label={booking.status || "pending"} tone={toneForStatus(booking.status || "pending")} />
              </View>
              <Text style={styles.meta} numberOfLines={2}>
                {booking.recipientPhone}{booking.recipientAddress ? ` · ${booking.recipientAddress}` : ""}
              </Text>
              <View style={styles.rowBottom}>
                <Text style={styles.code}>{booking.consignmentId || booking.trackingCode || "—"}</Text>
                <Text style={styles.amount}>{formatMoney(booking.codAmount, symbol)}</Text>
              </View>
            </Pressable>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  listCard: { padding: 0, overflow: "hidden" },
  row: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xs },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  rowBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  borderTop: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  title: { color: colors.text, fontSize: 13, fontWeight: "600", fontFamily: typography.medium, flex: 1 },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  code: { color: colors.textSecondary, fontSize: 11, fontFamily: typography.mono },
  amount: { color: colors.text, fontSize: 13, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: 12, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
