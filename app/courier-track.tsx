import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { colors, labelize, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { formatDateTime, getErrorMessage } from "@/lib/format";
import type { CourierTrackResponse } from "@/lib/types";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  EmptyState,
  ErrorState,
  InfoRow,
  LoadingState,
  Screen,
  SearchInput,
  SectionTitle,
} from "@/components/ui";

const MODES = [
  { value: "cid", label: "Consignment ID" },
  { value: "invoice", label: "Invoice / Order #" },
  { value: "tracking", label: "Tracking code" },
];

export default function CourierTrackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; q?: string }>();
  const { can } = useAuth();
  const [mode, setMode] = useState(MODES.some((item) => item.value === params.mode) ? String(params.mode) : "cid");
  const [query, setQuery] = useState(params.q ? String(params.q) : "");
  const [data, setData] = useState<CourierTrackResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(
    async (nextMode = mode, nextQuery = query) => {
      const value = nextQuery.trim();
      if (!value) {
        setError("Enter a consignment ID, invoice or tracking code.");
        return;
      }
      setLoading(true);
      setError(null);
      setData(null);
      try {
        const result = await apiRequest<CourierTrackResponse>(
          `/courier/track?mode=${nextMode}&q=${encodeURIComponent(value)}`,
        );
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "No parcel found for this search."));
      } finally {
        setLoading(false);
      }
    },
    [mode, query],
  );

  useEffect(() => {
    if (params.q) {
      void search(
        MODES.some((item) => item.value === params.mode) ? String(params.mode) : "cid",
        String(params.q),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!can("courier.view")) {
    return (
      <Screen>
        <BackHeader title="Track parcel" onBack={() => router.back()} />
        <Card>
          <EmptyState title="Tracking not available" description="Your account does not have courier view permission." />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <BackHeader title="Track parcel" subtitle="Live SteadFast status" onBack={() => router.back()} />
      <ChipRow>
        {MODES.map((item) => (
          <Chip key={item.value} label={item.label} active={mode === item.value} onPress={() => setMode(item.value)} />
        ))}
      </ChipRow>
      <View style={styles.searchRow}>
        <View style={styles.flex}>
          <SearchInput
            value={query}
            onChangeText={setQuery}
            placeholder="Consignment ID / invoice / tracking"
            onSubmitEditing={() => void search()}
          />
        </View>
        <Button label="Track" onPress={() => void search()} loading={loading} disabled={loading} />
      </View>

      {error ? (
        <Card>
          <ErrorState message={error} onRetry={() => void search()} />
        </Card>
      ) : null}
      {loading ? <LoadingState label="Checking SteadFast…" /> : null}

      {data ? (
        <>
          <Card style={styles.sectionCard}>
            <View style={styles.statusRow}>
              <View style={styles.flex}>
                <Text style={styles.title}>{data.invoice || data.consignmentId || data.query}</Text>
                <Text style={styles.meta}>{data.query}</Text>
              </View>
              <Badge
                label={labelize(data.deliveryStatus || "unknown")}
                tone={toneForStatus(data.deliveryStatus)}
              />
            </View>
            {data.returnStatus ? (
              <InfoRow label="Return status" value={labelize(data.returnStatus)} />
            ) : null}
            <InfoRow label="Consignment" value={data.consignmentId || "—"} mono />
            <InfoRow label="Tracking code" value={data.trackingCode || "—"} mono />
            <InfoRow label="Invoice" value={data.invoice || "—"} mono />
          </Card>

          <Card style={styles.sectionCard}>
            <SectionTitle title="Timeline" subtitle="Tracking steps" />
            {(data.steps || []).length === 0 ? (
              <Text style={styles.meta}>No tracking steps returned yet.</Text>
            ) : (
              (data.steps || []).map((step, index) => (
                <View key={`${step.text}-${index}`} style={styles.stepRow}>
                  <View style={styles.rail}>
                    <View style={[styles.dot, index === 0 && styles.dotActive]} />
                    {index < (data.steps || []).length - 1 ? <View style={styles.line} /> : null}
                  </View>
                  <View style={[styles.flex, styles.stepBody]}>
                    <Text style={styles.stepText}>{step.text}</Text>
                    {step.createdAt ? (
                      <Text style={styles.meta}>{formatDateTime(step.createdAt)}</Text>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  sectionCard: { gap: spacing.md },
  statusRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  stepRow: { flexDirection: "row", gap: spacing.md },
  rail: { width: 12, alignItems: "center" },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
    marginTop: 5,
  },
  dotActive: { backgroundColor: colors.primary },
  line: { flex: 1, width: 1, backgroundColor: colors.border, marginTop: 4 },
  stepBody: { gap: 2, paddingBottom: spacing.md },
  stepText: {
    color: colors.text,
    fontSize: 13,
    fontFamily: typography.medium,
    fontWeight: "500",
  },
});
