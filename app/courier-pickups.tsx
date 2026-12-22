import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { MapPin, RefreshCw } from "lucide-react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/format";
import type { PickupResult, PoliceStation } from "@/lib/types";
import {
  BackHeader,
  Button,
  Card,
  Chip,
  ChipRow,
  EmptyState,
  ErrorState,
  Field,
  InfoRow,
  LoadingState,
  Screen,
  SearchInput,
  SectionTitle,
} from "@/components/ui";

export default function CourierPickupsScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stationSearch, setStationSearch] = useState("");
  const [station, setStation] = useState<PoliceStation | null>(null);
  const [address, setAddress] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [estimQty, setEstimQty] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<PickupResult | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("courier.pickup")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const data = await apiRequest<PoliceStation[]>("/courier/police-stations");
        setStations(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load police stations."));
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

  const filteredStations = useMemo(() => {
    const term = stationSearch.trim().toLowerCase();
    if (!term) return stations.slice(0, 30);
    return stations
      .filter((item) =>
        [item.name, item.district, item.searchTags || ""].join(" ").toLowerCase().includes(term),
      )
      .slice(0, 30);
  }, [stationSearch, stations]);

  if (!can("courier.pickup")) {
    return (
      <Screen>
        <BackHeader title="Pickups" onBack={() => router.back()} />
        <Card><EmptyState title="Pickup permission required" /></Card>
      </Screen>
    );
  }

  const submitPickup = async () => {
    if (!address.trim()) {
      showToast("Pickup address is required.", "error");
      return;
    }
    if (!station) {
      showToast("Select a police station.", "error");
      return;
    }
    if (!/^01\d{9}$/.test(contactNumber.trim())) {
      showToast("Enter a valid 11-digit contact number.", "error");
      return;
    }
    setSubmitting(true);
    setResult(null);
    try {
      const response = await apiRequest<PickupResult>("/courier/pickups", {
        method: "POST",
        body: {
          address: address.trim(),
          policeStationId: station.id,
          contactNumber: contactNumber.trim(),
          ...(estimQty.trim() && Number(estimQty) >= 0 ? { estimQty: Number(estimQty) } : {}),
          ...(note.trim() ? { note: note.trim() } : {}),
        },
      });
      setResult(response);
      showToast("Pickup requested.", "success");
      setAddress("");
      setNote("");
      setEstimQty("");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not request pickup."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title="Courier pickups"
        subtitle="Request a SteadFast pickup"
        onBack={() => router.back()}
        right={<Button label="Refresh" size="sm" variant="secondary" icon={RefreshCw} onPress={() => void load("refresh")} />}
      />
      {error && stations.length === 0 ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {loading && stations.length === 0 ? <LoadingState label="Loading police stations…" /> : null}
      {result ? (
        <Card style={styles.resultCard}>
          <SectionTitle title="Pickup requested" icon={MapPin} tone="success" />
          <InfoRow label="Pickup ID" value={result.pickupId != null ? String(result.pickupId) : "—"} mono />
          <InfoRow label="Requested" value={result.createdAt || "—"} />
          <InfoRow label="Status" value={result.status || "—"} />
          {result.message ? <Text style={styles.meta}>{result.message}</Text> : null}
        </Card>
      ) : null}

      <Card style={styles.formCard}>
        <SectionTitle title="Request pickup" />
        <Field label="Pickup address" value={address} onChangeText={setAddress} placeholder="Full pickup address" multiline />
        <Field label="Contact number" value={contactNumber} onChangeText={setContactNumber} placeholder="01XXXXXXXXX" keyboardType="phone-pad" />
        <Field label="Estimated parcels" value={estimQty} onChangeText={setEstimQty} placeholder="Optional" keyboardType="number-pad" />
        <Field label="Note" value={note} onChangeText={setNote} placeholder="Optional note" multiline />
      </Card>

      <SectionTitle title="Police station" subtitle={station ? `Selected: ${station.name} · ${station.district}` : "Search and select a station"} />
      <SearchInput value={stationSearch} onChangeText={setStationSearch} placeholder="Station name or district…" />
      {filteredStations.length === 0 ? (
        <Card><EmptyState title="No police stations found" description="Try another search term." /></Card>
      ) : (
        <View style={styles.stationList}>
          {filteredStations.map((item) => {
            const active = station?.id === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setStation(item)}
                style={[styles.stationRow, active && styles.stationActive]}
              >
                <View style={styles.flex}>
                  <Text style={[styles.stationName, active && { color: colors.primary }]} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.meta} numberOfLines={1}>{item.district}</Text>
                </View>
                {active ? <Chip label="Selected" active onPress={() => undefined} /> : null}
              </Pressable>
            );
          })}
        </View>
      )}

      <Button
        label="Request pickup"
        onPress={() => void submitPickup()}
        loading={submitting}
        disabled={submitting}
        size="lg"
        fullWidth
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  formCard: { gap: spacing.md },
  resultCard: { gap: spacing.sm },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  stationList: { gap: spacing.sm },
  stationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: "rgba(255,255,255,0.9)",
  },
  stationActive: { borderColor: colors.primaryBorder, backgroundColor: colors.primarySoft },
  stationName: { color: colors.text, fontSize: 12.5, fontWeight: "600", fontFamily: typography.medium },
});
