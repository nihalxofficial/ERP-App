import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Camera, History, RefreshCw, ScanLine } from "lucide-react-native";
import { colors, labelize, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { formatDateTime, getErrorMessage } from "@/lib/format";
import type { ScanHistoryResponse, ScanResult } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";
import { AppHeader } from "@/components/AppHeader";

const RANGES = [
  { value: "today", label: "Today" },
  { value: "7days", label: "7D" },
  { value: "30days", label: "30D" },
  { value: "all", label: "All" },
];

const BARCODE_TYPES = [
  "qr",
  "code128",
  "code39",
  "code93",
  "codabar",
  "ean13",
  "ean8",
  "itf14",
  "upc_a",
  "upc_e",
] as const;

export default function ScanScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [permission, requestPermission] = useCameraPermissions();
  const [code, setCode] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lockRef = useRef(false);

  const [history, setHistory] = useState<ScanHistoryResponse | null>(null);
  const [range, setRange] = useState("today");
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const loadHistory = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("courier.scan")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoadingHistory(true);
      setHistoryError(null);
      try {
        const data = await apiRequest<ScanHistoryResponse>(
          `/scans/history?range=${range}&page=1&perPage=20`,
        );
        setHistory(data);
      } catch (err) {
        setHistoryError(getErrorMessage(err, "Could not load scan history."));
      } finally {
        setLoadingHistory(false);
        setRefreshing(false);
      }
    },
    [can, range],
  );

  useEffect(() => {
    void loadHistory("initial");
  }, [loadHistory]);

  const runScan = async (raw: string, device: string) => {
    const value = raw.trim();
    if (!value || lockRef.current) return;
    lockRef.current = true;
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const response = await apiRequest<ScanResult>("/scans", {
        method: "POST",
        body: { code: value, device },
      });
      setResult(response);
      setCode("");
      await loadHistory("refresh");
    } catch (err) {
      setError(getErrorMessage(err, "Scan failed."));
    } finally {
      setSubmitting(false);
      lockRef.current = false;
    }
  };

  const openCamera = async () => {
    setError(null);
    if (!permission?.granted) {
      const granted = await requestPermission();
      if (!granted.granted) {
        setError("Camera permission is required to scan barcodes.");
        return;
      }
    }
    setCameraOpen(true);
  };

  if (!can("courier.scan")) {
    return (
      <Screen>
        <AppHeader title="Scan" subtitle="Return parcel scan" />
        <Card>
          <EmptyState
            title="Scan not allowed"
            description="Your account does not have Scan & Restock permission."
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={() => void loadHistory("refresh")}>
      <AppHeader title="Scan" subtitle="Return parcel scan and restock" />

      <Card style={styles.scanCard}>
        <SectionTitle
          title="Scan barcode"
          subtitle="Consignment, tracking or invoice"
          icon={ScanLine}
          tone="primary"
        />
        {cameraOpen ? (
          <View style={styles.cameraBox}>
            <CameraView
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
              onBarcodeScanned={({ data }) => {
                if (lockRef.current) return;
                setCameraOpen(false);
                void runScan(data, "Camera");
              }}
            />
            <View style={styles.cameraFooter}>
              <Text style={styles.meta}>Hold the barcode inside the camera frame.</Text>
              <Button
                label="Close camera"
                variant="secondary"
                size="sm"
                onPress={() => setCameraOpen(false)}
              />
            </View>
          </View>
        ) : (
          <>
            <Field
              label="Barcode value"
              value={code}
              onChangeText={setCode}
              placeholder="Scan or type barcode…"
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={() => void runScan(code, "Manual entry")}
            />
            <View style={styles.scanActions}>
              <Button
                label="Scan & restock"
                icon={ScanLine}
                onPress={() => void runScan(code, "Manual entry")}
                loading={submitting}
                disabled={submitting || !code.trim()}
                style={styles.flex}
              />
              <Button
                label="Camera"
                variant="secondary"
                icon={Camera}
                onPress={() => void openCamera()}
                disabled={submitting}
                style={styles.flex}
              />
            </View>
          </>
        )}
      </Card>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {result ? (
        <Card style={styles.resultCard}>
          <View style={styles.resultTop}>
            <View style={styles.flex}>
              <Text style={styles.resultTitle}>Stock restocked</Text>
              <Text style={styles.meta}>
                {[result.invoice, result.consignmentId, result.trackingCode]
                  .filter(Boolean)
                  .join(" · ") || result.scannedAt}
              </Text>
            </View>
            <Badge
              label={labelize(result.parcelStatus || result.returnStatus || "scanned")}
              tone={toneForStatus(result.parcelStatus || result.returnStatus)}
            />
          </View>
          {(result.items || []).map((item, index) => (
            <View key={`${item.name}-${index}`} style={styles.itemRow}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.itemQty}>+{item.quantity}</Text>
            </View>
          ))}
          <View style={styles.scanActions}>
            {result.orderId ? (
              <Button
                label="Open order"
                variant="secondary"
                size="sm"
                onPress={() => router.push(`/order/${result.orderId}`)}
              />
            ) : null}
            <Button label="Dismiss" variant="ghost" size="sm" onPress={() => setResult(null)} />
          </View>
        </Card>
      ) : null}

      <SectionTitle
        title="Scan history"
        subtitle={
          history
            ? `${history.totalResults} scans · page ${history.page} of ${Math.max(1, history.totalPages)}`
            : undefined
        }
        icon={History}
        tone="violet"
        action={
          <Button
            label="Refresh"
            size="sm"
            variant="secondary"
            icon={RefreshCw}
            onPress={() => void loadHistory("refresh")}
          />
        }
      />

      <ChipRow>
        {RANGES.map((option) => (
          <Chip key={option.value} label={option.label} active={range === option.value} onPress={() => setRange(option.value)} />
        ))}
      </ChipRow>

      {loadingHistory && !history ? <LoadingState label="Loading scan history…" /> : null}
      {historyError && !history ? (
        <ErrorState message={historyError} onRetry={() => void loadHistory("initial")} />
      ) : null}
      {history && history.rows.length === 0 && !loadingHistory ? (
        <Card>
          <EmptyState title="No scans yet" description="Scan a returned parcel barcode to restock products." />
        </Card>
      ) : null}

      {history && history.rows.length > 0 ? (
        <Card style={styles.listCard}>
          {history.rows.map((row, index) => (
            <Pressable
              key={row.id}
              onPress={() => (row.orderId ? router.push(`/order/${row.orderId}`) : undefined)}
              accessibilityRole={row.orderId ? "button" : undefined}
              style={({ pressed }) => [
                styles.historyRow,
                index > 0 && styles.rowBorder,
                pressed && row.orderId ? { backgroundColor: colors.surfacePressed } : undefined,
              ]}
            >
              <View style={styles.rowTop}>
                <Text style={styles.historyTitle} numberOfLines={1}>
                  {row.invoice || row.consignmentId || row.trackingCode || `Scan #${row.id}`}
                </Text>
                <Badge
                  label={labelize(row.parcelStatus || row.returnStatus || "scanned")}
                  tone={toneForStatus(row.parcelStatus || row.returnStatus)}
                />
              </View>
              <Text style={styles.meta}>
                {formatDateTime(row.scannedAt)} · {row.device || row.scannedBy || "—"}
              </Text>
              {(row.items || []).length > 0 ? (
                <Text style={styles.meta} numberOfLines={2}>
                  {(row.items || [])
                    .map((item) => `${item.name} ×${item.quantity}`)
                    .join(", ")}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  scanCard: { gap: spacing.md },
  scanActions: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  cameraBox: {
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  camera: { width: "100%", height: 360 },
  cameraFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surfaceMuted,
  },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecdd3",
    borderRadius: 12,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
  resultCard: { gap: spacing.md },
  resultTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  resultTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
  },
  itemName: { color: colors.text, fontSize: 13, fontFamily: typography.body, flex: 1 },
  itemQty: {
    color: colors.success,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  listCard: { padding: 0, overflow: "hidden" },
  historyRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xs },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  historyTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.mono,
    flex: 1,
  },
});
