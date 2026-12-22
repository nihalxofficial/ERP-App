import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { CheckCircle2, Pencil, Plus, RefreshCw, Store, Trash2, Unplug, Wifi } from "lucide-react-native";
import { colors, radii, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/format";
import type { StoreIntegrationView, StoresResponse } from "@/lib/types";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  CheckBox,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  InfoRow,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";

const EMPTY_FORM = {
  name: "",
  domain: "",
  consumerKey: "",
  consumerSecret: "",
  webhookSecret: "",
  wordpressUsername: "",
  wordpressPassword: "",
  steadfastName: "",
  apiKey: "",
  secretKey: "",
  webhookToken: "",
  baseUrl: "",
  pickupAddressId: "",
  autoBook: false,
};

export default function StoresScreen() {
  const router = useRouter();
  const { user, can } = useAuth();
  const allowed = user?.role === "admin" || can("stores.manage");
  const [data, setData] = useState<StoresResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editStore, setEditStore] = useState<StoreIntegrationView | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [disconnectTarget, setDisconnectTarget] = useState<{
    store: StoreIntegrationView;
    kind: "woocommerce" | "steadfast" | "delete";
    clearCredentials: boolean;
  } | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!allowed) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await apiRequest<StoresResponse>("/stores");
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load stores."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [allowed],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  if (!allowed) {
    return (
      <Screen>
        <BackHeader title="Stores" onBack={() => router.back()} />
        <Card><EmptyState title="Stores admin only" description="Store integrations are managed by administrators." /></Card>
      </Screen>
    );
  }

  const setField = <K extends keyof typeof EMPTY_FORM>(key: K, value: (typeof EMPTY_FORM)[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const openAdd = () => {
    setEditStore(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (store: StoreIntegrationView) => {
    setEditStore(store);
    setForm({
      ...EMPTY_FORM,
      name: store.name || "",
      domain: store.domain || store.woocommerce?.domain || "",
      consumerKey: store.woocommerce?.consumerKey || "",
      wordpressUsername: store.woocommerce?.wordpressUsername || "",
      steadfastName: store.steadfast?.name || "",
      apiKey: store.steadfast?.apiKey || "",
      baseUrl: store.steadfast?.baseUrl || "",
      pickupAddressId: store.steadfast?.pickupAddressId != null ? String(store.steadfast.pickupAddressId) : "",
      autoBook: Boolean(store.steadfast?.autoBook),
    });
    setDialogOpen(true);
  };

  const saveStore = async () => {
    if (!form.name.trim()) {
      showToast("Store name is required.", "error");
      return;
    }
    setSaving(true);
    try {
      const woocommerce: Record<string, unknown> = {
        domain: form.domain.trim() || undefined,
        consumerKey: form.consumerKey.trim() || undefined,
        wordpressUsername: form.wordpressUsername.trim() || undefined,
      };
      if (form.consumerSecret.trim()) woocommerce.consumerSecret = form.consumerSecret.trim();
      if (form.webhookSecret.trim()) woocommerce.webhookSecret = form.webhookSecret.trim();
      if (form.wordpressPassword.trim()) woocommerce.wordpressApplicationPassword = form.wordpressPassword.trim();

      const steadfast: Record<string, unknown> = {
        name: form.steadfastName.trim() || undefined,
        apiKey: form.apiKey.trim() || undefined,
        baseUrl: form.baseUrl.trim() || undefined,
        autoBook: form.autoBook,
      };
      if (form.secretKey.trim()) steadfast.secretKey = form.secretKey.trim();
      if (form.webhookToken.trim()) steadfast.webhookToken = form.webhookToken.trim();
      if (form.pickupAddressId.trim()) {
        const pickup = Number(form.pickupAddressId);
        if (Number.isInteger(pickup) && pickup > 0) steadfast.pickupAddressId = pickup;
      }

      if (editStore) {
        await apiRequest(`/stores/${editStore.id}`, {
          method: "PATCH",
          body: { name: form.name.trim(), domain: form.domain.trim() || undefined, woocommerce, steadfast },
        });
        showToast("Store updated.", "success");
      } else {
        const hasSteadfast = Boolean(
          form.apiKey.trim() ||
            form.secretKey.trim() ||
            form.webhookToken.trim() ||
            form.baseUrl.trim(),
        );
        await apiRequest("/stores", {
          method: "POST",
          body: {
            name: form.name.trim(),
            domain: form.domain.trim() || undefined,
            woocommerce: { ...woocommerce, enabled: true },
            steadfast: hasSteadfast ? { ...steadfast, enabled: true } : undefined,
          },
        });
        showToast("Store added.", "success");
      }
      setDialogOpen(false);
      setEditStore(null);
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not save store."), "error");
    } finally {
      setSaving(false);
    }
  };

  const activateStore = async (store: StoreIntegrationView) => {
    setBusyId(store.id);
    try {
      await apiRequest(`/stores/${store.id}/activate`, { method: "POST", body: {} });
      showToast(`${store.name} activated.`, "success");
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not activate store."), "error");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDisconnect = async () => {
    if (!disconnectTarget) return;
    setDisconnecting(true);
    try {
      const { store, kind, clearCredentials } = disconnectTarget;
      if (kind === "delete") {
        await apiRequest(`/stores/${store.id}`, { method: "DELETE" });
        showToast("Store deleted.", "success");
      } else {
        await apiRequest(`/stores/${store.id}/${kind}/disconnect`, {
          method: "POST",
          body: { clearCredentials },
        });
        showToast(
          `${kind === "woocommerce" ? "WooCommerce" : "SteadFast"} disconnected${clearCredentials ? " and credentials cleared" : ""}.`,
          "success",
        );
      }
      setDisconnectTarget(null);
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Action failed."), "error");
    } finally {
      setDisconnecting(false);
    }
  };

  const testIntegration = async (store: StoreIntegrationView, kind: "woocommerce" | "steadfast") => {
    setBusyId(store.id);
    try {
      const result = await apiRequest<{ ok?: boolean; message?: string; balance?: number | null }>(
        `/stores/${store.id}/${kind}/test`,
        { method: "POST", body: {} },
      );
      showToast(
        result?.ok === false ? `${kind} test failed: ${result.message || "check settings"}` : `${kind === "woocommerce" ? "WooCommerce" : "SteadFast"} connected${result?.balance != null ? ` · balance ${result.balance}` : ""}.`,
        result?.ok === false ? "error" : "success",
      );
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, `Could not test ${kind}.`), "error");
    } finally {
      setBusyId(null);
    }
  };

  const stores = data?.stores || [];

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title="Stores"
        subtitle="WooCommerce and SteadFast connections"
        onBack={() => router.back()}
        right={<Button label="Add store" size="sm" icon={Plus} onPress={openAdd} />}
      />
      {loading && !data ? <LoadingState label="Loading stores…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {error && data ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
      {data && stores.length === 0 && !loading ? (
        <Card><EmptyState title="No stores configured" description="Add a WooCommerce store to start syncing." action={<Button label="Add store" onPress={openAdd} />} /></Card>
      ) : null}

      {stores.map((store) => (
        <Card key={store.id} style={styles.card}>
          <View style={styles.rowTop}>
            <View style={styles.flex}>
              <Text style={styles.name} numberOfLines={1}>{store.name}</Text>
              <Text style={styles.meta} numberOfLines={1}>{store.domain || store.woocommerce?.domain || "—"}</Text>
            </View>
            <View style={styles.badges}>
              {store.isActive ? <Badge label="Active" tone="success" /> : null}
              <Button label="Edit" size="sm" variant="secondary" icon={Pencil} onPress={() => openEdit(store)} />
            </View>
          </View>
          <View style={styles.cardActions}>
            {!store.isActive ? (
              <Button label="Activate store" size="sm" variant="soft" icon={CheckCircle2} loading={busyId === store.id} disabled={busyId === store.id} onPress={() => void activateStore(store)} />
            ) : null}
            <Button
              label="Delete store"
              size="sm"
              variant="ghost"
              icon={Trash2}
              onPress={() => setDisconnectTarget({ store, kind: "delete", clearCredentials: true })}
              disabled={busyId === store.id}
            />
          </View>
          <SectionTitle title="WooCommerce" />
          <InfoRow label="Store URL" value={store.woocommerce?.domain || "—"} />
          <InfoRow label="Status" value={store.woocommerce?.status || "—"} />
          <InfoRow label="Consumer key" value={store.woocommerce?.consumerKey || "—"} />
          <InfoRow label="Consumer secret" value={store.woocommerce?.hasConsumerSecret ? store.woocommerce?.consumerSecretMasked || "••••••••" : "Not set"} />
          <InfoRow label="Webhook secret" value={store.woocommerce?.hasWebhookSecret ? store.woocommerce?.webhookSecretMasked || "••••••••" : "Not set"} />
          {store.woocommerce?.lastError ? <Text style={styles.errorText}>{store.woocommerce.lastError}</Text> : null}
          <View style={styles.cardActions}>
            <Button label="Test WooCommerce" size="sm" variant="secondary" icon={Wifi} loading={busyId === store.id} disabled={busyId === store.id} onPress={() => void testIntegration(store, "woocommerce")} />
            <Button label="Disconnect Woo" size="sm" variant="ghost" icon={Unplug} onPress={() => setDisconnectTarget({ store, kind: "woocommerce", clearCredentials: false })} disabled={busyId === store.id} />
          </View>

          <SectionTitle title="SteadFast" />
          <InfoRow label="API key" value={store.steadfast?.apiKey || "—"} />
          <InfoRow label="Secret key" value={store.steadfast?.hasSecretKey ? store.steadfast?.secretKeyMasked || "••••••••" : "Not set"} />
          <InfoRow label="Webhook token" value={store.steadfast?.hasWebhookToken ? store.steadfast?.webhookTokenMasked || "••••••••" : "Not set"} />
          <InfoRow label="Base URL" value={store.steadfast?.baseUrl || "—"} />
          <InfoRow label="Pickup address ID" value={store.steadfast?.pickupAddressId != null ? String(store.steadfast.pickupAddressId) : "—"} />
          <InfoRow label="Auto-book" value={store.steadfast?.autoBook ? "Enabled" : "Disabled"} />
          <InfoRow label="Status" value={store.steadfast?.status || "—"} />
          {store.steadfast?.lastError ? <Text style={styles.errorText}>{store.steadfast.lastError}</Text> : null}
          <View style={styles.cardActions}>
            <Button label="Test SteadFast" size="sm" variant="secondary" icon={Wifi} loading={busyId === store.id} disabled={busyId === store.id} onPress={() => void testIntegration(store, "steadfast")} />
            <Button label="Disconnect SteadFast" size="sm" variant="ghost" icon={Unplug} onPress={() => setDisconnectTarget({ store, kind: "steadfast", clearCredentials: false })} disabled={busyId === store.id} />
          </View>
        </Card>
      ))}

      <Dialog
        visible={dialogOpen}
        title={editStore ? `Edit ${editStore.name}` : "Add store"}
        description={editStore ? "Leave secret fields blank to keep the saved value." : "Add a WooCommerce store, then configure SteadFast if needed."}
        onClose={() => setDialogOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setDialogOpen(false)} disabled={saving} />
            <Button label={editStore ? "Save changes" : "Add store"} onPress={() => void saveStore()} loading={saving} disabled={saving} />
          </>
        }
      >
        <Field label="Store name" value={form.name} onChangeText={(v) => setField("name", v)} placeholder="Primary Store" />
        <Field label="Store domain / URL" value={form.domain} onChangeText={(v) => setField("domain", v)} placeholder="https://store.example.com" autoCapitalize="none" />
        <Text style={styles.sectionLabel}>WooCommerce</Text>
        <Field label="Consumer key" value={form.consumerKey} onChangeText={(v) => setField("consumerKey", v)} placeholder="ck_..." autoCapitalize="none" />
        <Field label="Consumer secret" value={form.consumerSecret} onChangeText={(v) => setField("consumerSecret", v)} placeholder={editStore ? "Leave blank to keep" : "cs_..."} secureTextEntry autoCapitalize="none" />
        <Field label="Webhook secret" value={form.webhookSecret} onChangeText={(v) => setField("webhookSecret", v)} placeholder={editStore ? "Leave blank to keep" : "Webhook secret"} secureTextEntry autoCapitalize="none" />
        <Field label="WordPress username" value={form.wordpressUsername} onChangeText={(v) => setField("wordpressUsername", v)} placeholder="For media uploads" autoCapitalize="none" />
        <Field label="WordPress application password" value={form.wordpressPassword} onChangeText={(v) => setField("wordpressPassword", v)} placeholder={editStore ? "Leave blank to keep" : "Application password"} secureTextEntry autoCapitalize="none" />
        <Text style={styles.sectionLabel}>SteadFast (shared account)</Text>
        <Field label="Display name" value={form.steadfastName} onChangeText={(v) => setField("steadfastName", v)} placeholder="SteadFast" />
        <Field label="API key" value={form.apiKey} onChangeText={(v) => setField("apiKey", v)} autoCapitalize="none" />
        <Field label="Secret key" value={form.secretKey} onChangeText={(v) => setField("secretKey", v)} placeholder={editStore ? "Leave blank to keep" : "Secret key"} secureTextEntry autoCapitalize="none" />
        <Field label="Webhook token" value={form.webhookToken} onChangeText={(v) => setField("webhookToken", v)} placeholder={editStore ? "Leave blank to keep" : "Webhook token"} secureTextEntry autoCapitalize="none" />
        <Field label="Base URL" value={form.baseUrl} onChangeText={(v) => setField("baseUrl", v)} placeholder="https://portal.packzy.com/api/v1" autoCapitalize="none" />
        <Field label="Pickup address ID" value={form.pickupAddressId} onChangeText={(v) => setField("pickupAddressId", v)} keyboardType="number-pad" />
        <CheckBox checked={form.autoBook} onToggle={() => setField("autoBook", !form.autoBook)} label="Auto-book parcel when order moves to Processing" />
      </Dialog>

      <Dialog
        visible={Boolean(disconnectTarget)}
        title={
          disconnectTarget?.kind === "delete"
            ? `Delete ${disconnectTarget.store.name}?`
            : `Disconnect ${disconnectTarget?.kind === "woocommerce" ? "WooCommerce" : "SteadFast"}?`
        }
        description={
          disconnectTarget?.kind === "delete"
            ? "This removes the store integration. ERP data already synced from WooCommerce is not deleted."
            : "Disconnect stops the integration without deleting the store. You can reconnect later with the same saved credentials."
        }
        onClose={() => setDisconnectTarget(null)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setDisconnectTarget(null)} disabled={disconnecting} />
            <Button
              label={disconnectTarget?.kind === "delete" ? "Delete store" : "Disconnect"}
              variant="danger"
              onPress={() => void confirmDisconnect()}
              loading={disconnecting}
              disabled={disconnecting}
            />
          </>
        }
      >
        {disconnectTarget && disconnectTarget.kind !== "delete" ? (
          <CheckBox
            checked={disconnectTarget.clearCredentials}
            onToggle={() =>
              setDisconnectTarget((current) =>
                current ? { ...current, clearCredentials: !current.clearCredentials } : current,
              )
            }
            label="Also clear saved keys/secrets"
          />
        ) : null}
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { gap: spacing.sm },
  rowTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  badges: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  cardActions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, alignItems: "center" },
  name: { color: colors.text, fontSize: 15, fontWeight: "700", fontFamily: typography.bold },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  sectionLabel: { color: colors.textMuted, fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1, fontFamily: typography.bold, marginTop: spacing.sm },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: radii.md, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 11, fontFamily: typography.body },
});
