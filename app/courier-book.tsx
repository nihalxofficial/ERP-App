import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { formatDateTime, formatMoney, getErrorMessage } from "@/lib/format";
import type { OrderDetail, UnbookedOrder } from "@/lib/types";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  CheckBox,
  Chip,
  ChipRow,
  EmptyState,
  Field,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";

export default function CourierBookScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ orderId?: string }>();
  const { can } = useAuth();
  const [mode, setMode] = useState<"single" | "unbooked">("single");

  const [invoice, setInvoice] = useState("");
  const [orderId, setOrderId] = useState(params.orderId ? String(params.orderId) : "");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [codAmount, setCodAmount] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [unbooked, setUnbooked] = useState<UnbookedOrder[]>([]);
  const [unbookedLoading, setUnbookedLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bookingBulk, setBookingBulk] = useState(false);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);

  const loadUnbooked = useCallback(async () => {
    setUnbookedLoading(true);
    try {
      const rows = await apiRequest<UnbookedOrder[]>("/courier/unbooked");
      setUnbooked(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load unbooked orders."));
    } finally {
      setUnbookedLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode === "unbooked") void loadUnbooked();
  }, [mode, loadUnbooked]);

  useEffect(() => {
    const id = Number(params.orderId);
    if (!Number.isInteger(id) || id <= 0 || !can("courier.book")) return;
    let cancelled = false;
    (async () => {
      try {
        const order = await apiRequest<OrderDetail>(`/orders/${id}`);
        if (cancelled) return;
        setOrderId(String(order.id));
        setInvoice(order.invoice || `INV-${order.number}`);
        setRecipientName(
          order.customerName || `${order.firstName || ""} ${order.lastName || ""}`.trim(),
        );
        setRecipientPhone(order.phone || "");
        setRecipientAddress(order.address || order.address1 || "");
        setCodAmount(String(order.codCap ?? order.total ?? 0));
        setNote(order.customerNote || "");
      } catch {
        // user can still fill the form manually
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [can, params.orderId]);

  if (!can("courier.book")) {
    return (
      <Screen>
        <BackHeader title="Book parcel" onBack={() => router.back()} />
        <Card>
          <EmptyState
            title="Booking not allowed"
            description="Your account does not have permission to create courier bookings."
          />
        </Card>
      </Screen>
    );
  }

  const handleSingle = async () => {
    if (
      !invoice.trim() ||
      !recipientName.trim() ||
      !recipientPhone.trim() ||
      !recipientAddress.trim() ||
      !codAmount.trim()
    ) {
      setError("Fill invoice, recipient, phone, address and COD amount.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const payload: Record<string, unknown> = {
        invoice: invoice.trim(),
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        recipientAddress: recipientAddress.trim(),
        codAmount: Number(codAmount),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(orderId.trim() && Number.isInteger(Number(orderId))
          ? { orderId: Number(orderId) }
          : {}),
      };
      const result = await apiRequest<{
        consignmentId: string;
        trackingCode?: string;
        status?: string;
      }>("/courier/book", { method: "POST", body: payload });
      setMessage(
        `Booked ${result.consignmentId}${result.trackingCode ? ` · ${result.trackingCode}` : ""}`,
      );
      setInvoice("");
      setRecipientName("");
      setRecipientPhone("");
      setRecipientAddress("");
      setCodAmount("");
      setNote("");
    } catch (err) {
      setError(getErrorMessage(err, "Could not book this parcel."));
    } finally {
      setSubmitting(false);
    }
  };

  const fillFromOrder = (order: UnbookedOrder) => {
    setOrderId(String(order.id));
    setInvoice(order.number);
    setRecipientName(order.customerName);
    setRecipientPhone(order.phone || "");
    setRecipientAddress(order.address || "");
    setCodAmount(String(order.codAmount));
    setMode("single");
  };

  const toggleOrder = (id: number) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  };

  const handleBulk = async () => {
    if (selectedIds.length === 0) return;
    setBookingBulk(true);
    setBulkMessage(null);
    setError(null);
    try {
      const results = await apiRequest<
        Array<{ id: number; ok: boolean; skipped?: boolean; reason?: string; consignmentId?: string }>
      >("/courier/book-orders", { method: "POST", body: { orderIds: selectedIds } });
      const okCount = results.filter((item) => item.ok).length;
      setBulkMessage(`Booked ${okCount} of ${selectedIds.length} orders.`);
      setSelectedIds([]);
      await loadUnbooked();
    } catch (err) {
      setError(getErrorMessage(err, "Could not book selected orders."));
    } finally {
      setBookingBulk(false);
    }
  };

  return (
    <Screen>
      <BackHeader title="Book parcel" subtitle="SteadFast booking" onBack={() => router.back()} />

      <ChipRow>
        <Chip label="Single parcel" active={mode === "single"} onPress={() => setMode("single")} />
        <Chip label="Unbooked orders" active={mode === "unbooked"} onPress={() => setMode("unbooked")} />
      </ChipRow>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {mode === "single" ? (
        <Card style={styles.formCard}>
          <SectionTitle title="Parcel details" />
          {message ? (
            <View style={styles.successBox}>
              <Text style={styles.successText}>{message}</Text>
            </View>
          ) : null}
          <Field label="Invoice / Order #" value={invoice} onChangeText={setInvoice} placeholder="INV-1001" autoCapitalize="characters" />
          <Field label="Order ID (optional)" value={orderId} onChangeText={setOrderId} placeholder="123" keyboardType="number-pad" />
          <Field label="Recipient name" value={recipientName} onChangeText={setRecipientName} placeholder="Customer name" />
          <Field label="Phone" value={recipientPhone} onChangeText={setRecipientPhone} placeholder="01XXXXXXXXX" keyboardType="phone-pad" />
          <Field label="Address" value={recipientAddress} onChangeText={setRecipientAddress} placeholder="Full delivery address" multiline />
          <Field label="COD amount" value={codAmount} onChangeText={setCodAmount} placeholder="0" keyboardType="decimal-pad" />
          <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="Delivery note" multiline />
          <Button label="Send to courier" onPress={() => void handleSingle()} loading={submitting} disabled={submitting} size="lg" fullWidth />
        </Card>
      ) : (
        <Card style={styles.formCard}>
          <SectionTitle
            title="Unbooked orders"
            subtitle={`${unbooked.length} processing orders without a parcel`}
            action={
              <Button
                label={`Book selected (${selectedIds.length})`}
                size="sm"
                onPress={() => void handleBulk()}
                loading={bookingBulk}
                disabled={selectedIds.length === 0 || bookingBulk}
              />
            }
          />
          {bulkMessage ? (
            <View style={styles.successBox}>
              <Text style={styles.successText}>{bulkMessage}</Text>
            </View>
          ) : null}
          {unbookedLoading ? <LoadingState label="Loading unbooked orders…" /> : null}
          {!unbookedLoading && unbooked.length === 0 ? (
            <EmptyState title="No unbooked orders" description="Every processing order already has a parcel." />
          ) : null}
          {unbooked.map((order) => (
            <View key={order.id} style={styles.unbookedRow}>
              <View style={styles.unbookedTop}>
                <View style={styles.flex}>
                  <CheckBox
                    checked={selectedIds.includes(order.id)}
                    onToggle={() => toggleOrder(order.id)}
                    label={`#${order.number} · ${order.customerName}`}
                  />
                </View>
                <Pressable
                  onPress={() => fillFromOrder(order)}
                  accessibilityRole="button"
                  style={styles.fillButton}
                >
                  <Text style={styles.fillText}>Fill</Text>
                </Pressable>
              </View>
              <View style={styles.unbookedMeta}>
                <Text style={styles.meta}>
                  {order.phone || "—"} · {order.dateCreated ? formatDateTime(order.dateCreated) : "—"}
                </Text>
                <Badge label={formatMoney(order.codAmount)} tone="neutral" />
              </View>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  formCard: { gap: spacing.md },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecdd3",
    borderRadius: 12,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
  successBox: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 12,
    padding: spacing.md,
  },
  successText: { color: colors.success, fontSize: 12, fontFamily: typography.body },
  unbookedRow: {
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  unbookedTop: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  fillButton: {
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
    borderRadius: 999,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
  },
  fillText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "700",
    fontFamily: typography.bold,
  },
  unbookedMeta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingLeft: 26,
  },
  meta: { color: colors.textMuted, fontSize: 11, fontFamily: typography.body, flex: 1 },
});
