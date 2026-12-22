import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { colors, spacing, typography } from "@/constants/theme";
import { ApiError, apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/format";
import type { OrderDetail } from "@/lib/types";
import {
  BackHeader,
  Button,
  Card,
  Chip,
  ChipRow,
  Dialog,
  EmptyState,
  Field,
  Screen,
  SectionTitle,
} from "@/components/ui";

const EDITABLE_STATUSES = [
  "pending",
  "processing",
  "on-hold",
  "completed",
  "cancelled",
  "refunded",
  "failed",
];

export default function CourierResendScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [orderIdInput, setOrderIdInput] = useState("");
  const [invoice, setInvoice] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [codAmount, setCodAmount] = useState("");
  const [note, setNote] = useState("");
  const [orderId, setOrderId] = useState<number | null>(null);
  const [status, setStatus] = useState("processing");
  const [savingOrder, setSavingOrder] = useState(false);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [conflict, setConflict] = useState<{ oldConsignmentId?: string; oldStatus?: string } | null>(null);

  if (!can("courier.resend")) {
    return (
      <Screen>
        <BackHeader title="Resend parcel" onBack={() => router.back()} />
        <Card>
          <EmptyState
            title="Resend not allowed"
            description="Your account does not have permission to resend parcels."
          />
        </Card>
      </Screen>
    );
  }

  const loadOrder = async () => {
    const id = Number(orderIdInput);
    if (!Number.isInteger(id) || id <= 0) {
      setError("Enter a valid WooCommerce order ID.");
      return;
    }
    setLoadingOrder(true);
    setError(null);
    setMessage(null);
    try {
      const order = await apiRequest<OrderDetail>(`/orders/${id}`);
      setOrderId(order.id);
      setStatus(order.status || "processing");
      const base = (order.invoice || `INV-${order.number}`).replace(/-R-\d+$/, "");
      setInvoice(`${base}-R-${Math.floor(100000 + Math.random() * 900000)}`);
      setRecipientName(order.customerName || `${order.firstName || ""} ${order.lastName || ""}`.trim());
      setRecipientPhone(order.phone || "");
      setRecipientAddress(order.address || order.address1 || "");
      setCodAmount(String(order.codCap ?? order.total ?? 0));
      setNote(order.customerNote || "");
    } catch (err) {
      setError(getErrorMessage(err, "Could not load this order."));
    } finally {
      setLoadingOrder(false);
    }
  };

  const saveOrder = async () => {
    if (!orderId || !can("orders.edit")) return;
    setSavingOrder(true);
    setError(null);
    try {
      await apiRequest(`/orders/${orderId}`, {
        method: "PATCH",
        body: {
          status,
          codAmount: Number(codAmount) || 0,
          name: recipientName.trim(),
          phone: recipientPhone.trim(),
          address: recipientAddress.trim(),
          invoice: invoice.trim(),
          customerNote: note.trim(),
        },
      });
      showToast("Order saved to WooCommerce.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not save order."), "error");
    } finally {
      setSavingOrder(false);
    }
  };

  const submit = async (force = false) => {
    if (!orderId) {
      setError("Load an order first.");
      return;
    }
    if (!invoice.trim() || !recipientName.trim() || !recipientPhone.trim() || !recipientAddress.trim() || !codAmount.trim()) {
      setError("Fill invoice, recipient, phone, address and COD amount.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      const result = await apiRequest<{ consignmentId: string; trackingCode?: string }>(
        "/courier/resend",
        {
          method: "POST",
          body: {
            orderId,
            invoice: invoice.trim(),
            recipientName: recipientName.trim(),
            recipientPhone: recipientPhone.trim(),
            recipientAddress: recipientAddress.trim(),
            codAmount: Number(codAmount),
            ...(note.trim() ? { note: note.trim() } : {}),
            ...(force ? { force: true } : {}),
          },
        },
      );
      setConflict(null);
      setMessage(
        `Resent as ${result.consignmentId}${result.trackingCode ? ` · ${result.trackingCode}` : ""}`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.code === "ACTIVE_PARCEL") {
        const details = (err.details || {}) as { oldConsignmentId?: string; oldStatus?: string };
        setConflict({ oldConsignmentId: details.oldConsignmentId, oldStatus: details.oldStatus });
      } else {
        setError(getErrorMessage(err, "Could not resend parcel."));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <BackHeader title="Resend parcel" subtitle="Create a new consignment from an order" onBack={() => router.back()} />

      <Card style={styles.card}>
        <SectionTitle title="Load order" />
        <View style={styles.loadRow}>
          <View style={styles.flex}>
            <Field
              label="Order ID"
              value={orderIdInput}
              onChangeText={setOrderIdInput}
              placeholder="WooCommerce order ID"
              keyboardType="number-pad"
            />
          </View>
          <Button
            label="Load"
            variant="secondary"
            onPress={() => void loadOrder()}
            loading={loadingOrder}
            disabled={loadingOrder}
            style={styles.loadButton}
          />
        </View>
      </Card>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
      {message ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{message}</Text>
        </View>
      ) : null}

      {orderId ? (
        <Card style={styles.card}>
          <SectionTitle title={`Order #${orderId}`} subtitle="Review and resend" />
          <Text style={styles.label}>Status</Text>
          <ChipRow>
            {EDITABLE_STATUSES.map((option) => (
              <Chip key={option} label={option} active={status === option} onPress={() => setStatus(option)} />
            ))}
          </ChipRow>
          <Field label="New invoice" value={invoice} onChangeText={setInvoice} autoCapitalize="characters" />
          <Field label="Recipient name" value={recipientName} onChangeText={setRecipientName} />
          <Field label="Phone" value={recipientPhone} onChangeText={setRecipientPhone} keyboardType="phone-pad" />
          <Field label="Address" value={recipientAddress} onChangeText={setRecipientAddress} multiline />
          <Field label="COD amount" value={codAmount} onChangeText={setCodAmount} keyboardType="decimal-pad" />
          <Field label="Note" value={note} onChangeText={setNote} multiline />
          {can("orders.edit") ? (
            <Button
              label="Save to WooCommerce"
              variant="secondary"
              onPress={() => void saveOrder()}
              loading={savingOrder}
              disabled={savingOrder || submitting}
              fullWidth
            />
          ) : null}
          <Button
            label="Resend parcel"
            onPress={() => void submit(false)}
            loading={submitting}
            disabled={submitting || savingOrder}
            size="lg"
            fullWidth
          />
        </Card>
      ) : null}

      <Dialog
        visible={Boolean(conflict)}
        title="Active parcel exists"
        description={
          conflict
            ? `This order already has an active parcel${conflict.oldConsignmentId ? ` (${conflict.oldConsignmentId})` : ""}${conflict.oldStatus ? ` in status ${conflict.oldStatus}` : ""}. Resending will create another consignment.`
            : undefined
        }
        onClose={() => setConflict(null)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setConflict(null)} />
            <Button
              label="Resend anyway"
              variant="danger"
              onPress={() => void submit(true)}
              loading={submitting}
              disabled={submitting}
            />
          </>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: "500", fontFamily: typography.medium },
  flex: { flex: 1, minWidth: 0 },
  loadRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
  loadButton: { marginBottom: 1 },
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
});
