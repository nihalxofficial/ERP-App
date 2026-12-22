import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Check, Printer, RefreshCw, Truck } from "lucide-react-native";
import { colors, labelize, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth, useStore } from "@/lib/app-context";
import { printCourierLabels } from "@/lib/courier-labels";
import { formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { CourierResponse } from "@/lib/types";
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

const FILTERS = [
  { value: "all", label: "All" },
  { value: "in_review", label: "In review" },
  { value: "pending", label: "Pending" },
  { value: "delivery_processing", label: "Delivery" },
  { value: "cod_processing", label: "COD" },
  { value: "return_requests", label: "Returns" },
];

const RANGES = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "7days", label: "7D" },
  { value: "30days", label: "30D" },
];

export default function CourierScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const { selectedStore } = useStore();
  const canView = can("courier.view");
  const [filter, setFilter] = useState("all");
  const [range, setRange] = useState("all");
  const [page, setPage] = useState(1);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [data, setData] = useState<CourierResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!canView) {
        setLoading(false);
        return;
      }
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await apiRequest<CourierResponse>(
          `/courier?filter=${filter}&range=${range}&page=${page}`,
        );
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load courier data."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [canView, filter, page, range],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  const symbol = data?.currencySymbol || "৳";
  const states = data?.states || {};
  const bookingKey = (booking: CourierResponse["bookings"][number]) =>
    booking.consignmentId ||
    `${booking.invoice}|${booking.recipientPhone}|${booking.createdAt || ""}`;
  const selectedBookings = (data?.bookings || []).filter((booking) =>
    selectedKeys.includes(bookingKey(booking)),
  );
  const toggleSelection = (booking: CourierResponse["bookings"][number]) => {
    const key = bookingKey(booking);
    setSelectedKeys((current) =>
      current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
    );
  };

  return (
    <Screen
      refreshing={canView ? refreshing : false}
      onRefresh={canView ? () => void load("refresh") : undefined}
    >
      <AppHeader title="Courier" subtitle="SteadFast bookings and returns" />

      <View style={styles.actionRow}>
        {can("courier.book") ? (
          <Button
            label="Book"
            size="sm"
            onPress={() => router.push("/courier-book")}
          />
        ) : null}
        {can("courier.view") ? (
          <Button
            label="Track"
            size="sm"
            variant="secondary"
            onPress={() => router.push("/courier-track")}
          />
        ) : null}
        {can("courier.resend") ? (
          <Button
            label="Resend"
            size="sm"
            variant="secondary"
            onPress={() => router.push("/courier-resend")}
          />
        ) : null}
        {can("courier.view") ? (
          <Button
            label="Returns"
            size="sm"
            variant="secondary"
            onPress={() => router.push("/courier-returns")}
          />
        ) : null}
        {can("courier.view") ? (
          <>
            <Button
              label={selectionMode ? "Done" : "Select"}
              size="sm"
              variant={selectionMode ? "soft" : "secondary"}
              onPress={() => {
                if (selectionMode) {
                  setSelectionMode(false);
                  setSelectedKeys([]);
                } else {
                  setSelectionMode(true);
                }
              }}
            />
            <Button
              label={`Labels${selectedBookings.length ? ` (${selectedBookings.length})` : ""}`}
              size="sm"
              variant="soft"
              icon={Printer}
              disabled={
                !selectionMode
                  ? (data?.bookings.length || 0) === 0
                  : selectedBookings.length === 0
              }
              onPress={() =>
                void printCourierLabels(
                  selectionMode ? selectedBookings : data?.bookings || [],
                  selectedStore?.name || "ERP",
                  symbol,
                )
              }
            />
          </>
        ) : null}
      </View>

      {!canView ? (
        <Card>
          <EmptyState
            title="Courier list not available"
            description="Your account can use the courier actions above but cannot view parcels."
          />
        </Card>
      ) : (
        <>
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
            {RANGES.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                active={range === option.value}
                onPress={() => {
                  setRange(option.value);
                  setPage(1);
                }}
              />
            ))}
          </ChipRow>

          {data ? (
            <View style={styles.statsGrid}>
              <StatTile label="Balance" value={formatMoney(data.balance, symbol)} />
              <StatTile
                label="In review"
                value={formatNumber(states.in_review?.count ?? 0)}
                note={
                  states.in_review?.cod_amount
                    ? formatMoney(states.in_review.cod_amount, symbol)
                    : undefined
                }
              />
              <StatTile
                label="Delivery"
                value={formatNumber(states.delivery_processing?.count ?? 0)}
                note={
                  states.delivery_processing?.cod_amount
                    ? formatMoney(states.delivery_processing.cod_amount, symbol)
                    : undefined
                }
              />
              <StatTile
                label="COD processing"
                value={formatNumber(states.cod_processing?.count ?? 0)}
                note={
                  states.cod_processing?.cod_amount
                    ? formatMoney(states.cod_processing.cod_amount, symbol)
                    : undefined
                }
              />
              <StatTile
                label="Return requests"
                value={formatNumber(states.return_requests?.count ?? 0)}
              />
            </View>
          ) : null}

          <SectionTitle
            title="Parcels"
            subtitle={
              data?.totalResults != null
                ? `${formatNumber(data.totalResults)} parcels`
                : undefined
            }
            icon={Truck}
            tone="courier"
            action={
              <Button
                label="Refresh"
                size="sm"
                variant="secondary"
                icon={RefreshCw}
                onPress={() => void load("refresh")}
              />
            }
          />

          {loading && !data ? <LoadingState label="Loading parcels…" /> : null}
          {error && !data ? (
            <ErrorState message={error} onRetry={() => void load("initial")} />
          ) : null}
          {error && data ? (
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

          {data && data.bookings.length === 0 && !loading ? (
            <Card>
              <EmptyState
                title="No parcels found"
                description="Try another parcel state or time range."
              />
            </Card>
          ) : null}

          {data && data.bookings.length > 0 ? (
            <Card style={styles.listCard}>
              {data.bookings.map((booking, index) => {
                const tone = toneForStatus(booking.status);
                return (
                  <Pressable
                    key={`${booking.consignmentId}-${booking.invoice}-${index}`}
                    onPress={() =>
                      selectionMode
                        ? toggleSelection(booking)
                        : router.push(
                            `/courier-track?mode=cid&q=${encodeURIComponent(booking.consignmentId)}`,
                          )
                    }
                    accessibilityRole="button"
                    style={({ pressed }) => [
                      styles.row,
                      index > 0 && styles.rowBorder,
                      selectedKeys.includes(bookingKey(booking)) && styles.rowSelected,
                      pressed && { backgroundColor: colors.surfacePressed },
                    ]}
                  >
                    <View style={styles.rowTop}>
                      {selectionMode ? (
                        <View
                          style={[
                            styles.selectBox,
                            selectedKeys.includes(bookingKey(booking)) && styles.selectBoxOn,
                          ]}
                        >
                          {selectedKeys.includes(bookingKey(booking)) ? (
                            <Check size={12} color="#ffffff" strokeWidth={2.5} />
                          ) : null}
                        </View>
                      ) : null}
                      <Text style={styles.title} numberOfLines={1}>
                        {booking.recipientName || "—"} · {booking.invoice || "—"}
                      </Text>
                      <Badge label={labelize(booking.status)} tone={tone} />
                    </View>
                    <Text style={styles.meta} numberOfLines={2}>
                      {booking.recipientPhone}
                      {booking.recipientAddress ? ` · ${booking.recipientAddress}` : ""}
                    </Text>
                    <View style={styles.rowBottom}>
                      <Text style={styles.code}>
                        {booking.consignmentId || booking.trackingCode || "—"}
                      </Text>
                      <Text style={styles.amount}>
                        {formatMoney(booking.codAmount, symbol)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </Card>
          ) : null}

          {data && data.totalPages && data.totalPages > 1 ? (
            <View style={styles.pagination}>
              <Button
                label="Previous"
                variant="secondary"
                size="sm"
                disabled={page <= 1 || loading}
                onPress={() => setPage((current) => Math.max(1, current - 1))}
              />
              <Text style={styles.pageLabel}>
                {data.page || page} / {data.totalPages}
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
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  listCard: { padding: 0, overflow: "hidden" },
  row: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  rowSelected: { backgroundColor: "rgba(238,242,255,0.55)" },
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
  title: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.medium,
    flex: 1,
  },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  code: { color: colors.textSecondary, fontSize: 11, fontFamily: typography.mono },
  amount: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.medium,
    fontVariant: ["tabular-nums"],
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
  pagination: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  pageLabel: { color: colors.textSecondary, fontSize: 12, fontFamily: typography.mono },
});
