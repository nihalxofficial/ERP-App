import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { colors, labelize, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { formatDateTime, getErrorMessage } from "@/lib/format";
import type { ReturnRequestItem } from "@/lib/types";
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
  Field,
  InfoRow,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";

interface ReturnDetail {
  id: number | string;
  consignmentId?: string;
  invoice?: string;
  trackingCode?: string;
  orderId?: number | null;
  reason?: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  parcel?: {
    consignmentId?: string;
    invoice?: string;
    trackingCode?: string;
    recipientName?: string;
    recipientPhone?: string;
    recipientAddress?: string;
    codAmount?: number;
    deliveryStatus?: string;
    returnStatus?: string;
  };
}

const KINDS = [
  { value: "consignmentId", label: "Consignment" },
  { value: "invoice", label: "Invoice" },
  { value: "trackingCode", label: "Tracking" },
];

export default function CourierReturnsScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [items, setItems] = useState<ReturnRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState("consignmentId");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ReturnDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const openDetail = async (item: ReturnRequestItem) => {
    setDetailId(String(item.id));
    setDetail(null);
    setDetailLoading(true);
    try {
      const data = await apiRequest<ReturnDetail>(`/courier/returns/${item.id}`);
      setDetail(data);
    } catch (err) {
      setDetailId(null);
      setError(getErrorMessage(err, "Could not load return request."));
    } finally {
      setDetailLoading(false);
    }
  };

  const load = useCallback(async () => {
    if (!can("courier.view")) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await apiRequest<ReturnRequestItem[]>("/courier/returns?page=1");
      setItems(Array.isArray(rows) ? rows : []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load return requests."));
    } finally {
      setLoading(false);
    }
  }, [can]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async () => {
    if (!value.trim()) {
      setError("Enter a consignment ID, invoice or tracking code.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setMessage(null);
    try {
      await apiRequest("/courier/returns", {
        method: "POST",
        body: { [kind]: value.trim(), ...(reason.trim() ? { reason: reason.trim() } : {}) },
      });
      setMessage("Return request submitted.");
      setValue("");
      setReason("");
      await load();
    } catch (err) {
      setError(getErrorMessage(err, "Could not submit return request."));
    } finally {
      setSubmitting(false);
    }
  };

  if (!can("courier.view")) {
    return (
      <Screen>
        <BackHeader title="Returns" onBack={() => router.back()} />
        <Card>
          <EmptyState title="Returns not available" description="Your account does not have courier view permission." />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <BackHeader title="Return requests" subtitle="SteadFast returns" onBack={() => router.back()} />

      <Card style={styles.formCard}>
        <SectionTitle title="New return request" />
        {message ? (
          <View style={styles.successBox}>
            <Text style={styles.successText}>{message}</Text>
          </View>
        ) : null}
        {message ? (
          <Button label="Scan returned parcel" variant="secondary" onPress={() => router.push("/(tabs)/scan")} />
        ) : null}
        <ChipRow>
          {KINDS.map((item) => (
            <Chip key={item.value} label={item.label} active={kind === item.value} onPress={() => setKind(item.value)} />
          ))}
        </ChipRow>
        <Field label="Identifier" value={value} onChangeText={setValue} placeholder="Consignment / invoice / tracking value" autoCapitalize="characters" />
        <Field label="Reason (optional)" value={reason} onChangeText={setReason} placeholder="Customer refused, damaged, etc." multiline />
        <Button label="Submit return request" onPress={() => void handleSubmit()} loading={submitting} disabled={submitting} fullWidth />
      </Card>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <SectionTitle title="Return queue" subtitle={`${items.length} requests`} />
      {loading && items.length === 0 ? <LoadingState label="Loading returns…" /> : null}
      {!loading && error && items.length === 0 ? <ErrorState message={error} onRetry={() => void load()} /> : null}
      {!loading && items.length === 0 && !error ? (
        <Card>
          <EmptyState title="No return requests" description="New return requests from SteadFast appear here." />
        </Card>
      ) : null}

      {items.length > 0 ? (
        <Card style={styles.listCard}>
          {items.map((item, index) => {
            const tone = toneForStatus(item.status);
            return (
              <Pressable
                key={item.id}
                onPress={() => void openDetail(item)}
                accessibilityRole="button"
                style={[styles.row, index > 0 && styles.rowBorder]}
              >
                <View style={styles.rowTop}>
                  <Text style={styles.title} numberOfLines={1}>
                    {item.consignmentId || item.invoice || item.trackingCode || `#${item.id}`}
                  </Text>
                  <Badge label={labelize(item.status || "pending")} tone={tone} />
                </View>
                <Text style={styles.meta}>
                  {item.invoice ? `Invoice ${item.invoice} · ` : ""}
                  {item.reason || "No reason provided"}
                </Text>
                <Text style={styles.meta}>{formatDateTime(item.createdAt)}</Text>
              </Pressable>
            );
          })}
        </Card>
      ) : null}

      <Dialog
        visible={Boolean(detailId)}
        title={`Return request #${detailId || ""}`}
        description="SteadFast return request and linked parcel details."
        onClose={() => setDetailId(null)}
      >
        {detailLoading ? <LoadingState label="Loading return details…" /> : null}
        {detail ? (
          <>
            <InfoRow label="Status" value={labelize(detail.status)} />
            <InfoRow label="Consignment" value={detail.consignmentId || detail.parcel?.consignmentId || "—"} mono />
            <InfoRow label="Invoice" value={detail.invoice || detail.parcel?.invoice || "—"} mono />
            <InfoRow label="Tracking" value={detail.trackingCode || detail.parcel?.trackingCode || "—"} mono />
            <InfoRow label="Reason" value={detail.reason || "—"} />
            <InfoRow label="Requested" value={formatDateTime(detail.createdAt)} />
            {detail.parcel ? (
              <>
                <InfoRow label="Recipient" value={detail.parcel.recipientName || "—"} />
                <InfoRow label="Phone" value={detail.parcel.recipientPhone || "—"} mono />
                <InfoRow label="Address" value={detail.parcel.recipientAddress || "—"} />
                <InfoRow label="Delivery status" value={labelize(detail.parcel.deliveryStatus)} />
                <InfoRow label="Return status" value={labelize(detail.parcel.returnStatus)} />
              </>
            ) : null}
          </>
        ) : null}
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  formCard: { gap: spacing.md },
  successBox: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 12,
    padding: spacing.md,
  },
  successText: { color: colors.success, fontSize: 12, fontFamily: typography.body },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecdd3",
    borderRadius: 12,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
  listCard: { padding: 0, overflow: "hidden" },
  row: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xs },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  title: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.mono,
    flex: 1,
  },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
});
