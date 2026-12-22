import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Settings } from "lucide-react-native";
import { colors, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/format";
import type { SettingsData } from "@/lib/types";
import {
  BackHeader,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";

const FIELDS: Array<{ key: string; label: string; multiline?: boolean; placeholder?: string }> = [
  { key: "appName", label: "ERP name", placeholder: "ERP" },
  { key: "slogan", label: "Slogan", placeholder: "Short tagline" },
  { key: "phone", label: "Phone", placeholder: "Contact phone" },
  { key: "email", label: "Email", placeholder: "Contact email" },
  { key: "copyright", label: "Copyright line", placeholder: "© Your company" },
  { key: "address", label: "Address", placeholder: "Business address", multiline: true },
  { key: "description", label: "Short description", placeholder: "Workspace description", multiline: true },
];

export default function GeneralSettingsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!isAdmin) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const data = await apiRequest<SettingsData>("/settings");
        setValues(data?.settings || {});
      } catch (err) {
        setError(getErrorMessage(err, "Could not load settings."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAdmin],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  if (!isAdmin) {
    return (
      <Screen>
        <BackHeader title="General settings" onBack={() => router.back()} />
        <Card><EmptyState title="Admin only" description="General settings are available to administrators." /></Card>
      </Screen>
    );
  }

  const save = async () => {
    if (!(values.appName || "").trim()) {
      showToast("ERP name is required.", "error");
      return;
    }
    setSaving(true);
    try {
      await apiRequest("/settings", {
        method: "PATCH",
        body: { settings: values },
      });
      showToast("General settings saved.", "success");
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not save settings."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader title="General settings" subtitle="App name, contact and branding" onBack={() => router.back()} />
      {loading && Object.keys(values).length === 0 ? <LoadingState label="Loading settings…" /> : null}
      {error && Object.keys(values).length === 0 ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {!loading ? (
        <Card style={styles.card}>
          <SectionTitle title="Workspace branding" icon={Settings} tone="neutral" />
          {FIELDS.map((field) => (
            <Field
              key={field.key}
              label={field.label}
              value={values[field.key] || ""}
              onChangeText={(value) => setValues((current) => ({ ...current, [field.key]: value }))}
              placeholder={field.placeholder}
              multiline={field.multiline}
            />
          ))}
          <Button label="Save general settings" onPress={() => void save()} loading={saving} disabled={saving} size="lg" fullWidth />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
});
