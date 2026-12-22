import React, { useCallback, useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Boxes, SlidersHorizontal } from "lucide-react-native";
import { colors, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { ProductDetailData } from "@/lib/types";
import {
  BackHeader,
  Badge,
  Button,
  Card,
  Chip,
  ChipRow,
  Dialog,
  Divider,
  EmptyState,
  ErrorState,
  Field,
  InfoRow,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";

export default function ProductDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const productId = Number(params.id);
  const { can } = useAuth();
  const [detail, setDetail] = useState<ProductDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stockOpen, setStockOpen] = useState(false);
  const [direction, setDirection] = useState<"in" | "out">("in");
  const [quantity, setQuantity] = useState("");
  const [busy, setBusy] = useState(false);
  const [costInfo, setCostInfo] = useState<{
    cost?: number | null;
    stock?: number | null;
    note?: string | null;
    source?: string | null;
  } | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("products.view") || !Number.isInteger(productId) || productId <= 0) {
        setLoading(false);
        return;
      }
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [data, costData] = await Promise.all([
          apiRequest<ProductDetailData>(`/products/${productId}`),
          apiRequest<{
            cost?: number | null;
            stock?: number | null;
            note?: string | null;
            source?: string | null;
          } | null>(`/products/${productId}/cost`).catch(() => null),
        ]);
        setDetail(data);
        setCostInfo(costData);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load this product."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [can, productId],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  if (!can("products.view")) {
    return (
      <Screen>
        <BackHeader title="Product" onBack={() => router.back()} />
        <Card><EmptyState title="Products access required" /></Card>
      </Screen>
    );
  }

  const adjustStock = async () => {
    const amount = Number(quantity);
    if (!Number.isInteger(amount) || amount <= 0) {
      showToast("Enter a valid quantity.", "error");
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/products/${productId}/stock`, {
        method: "PATCH",
        body: { direction, quantity: amount },
      });
      setStockOpen(false);
      setQuantity("");
      showToast(`Stock ${direction === "in" ? "added" : "removed"}.`, "success");
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not update stock."), "error");
    } finally {
      setBusy(false);
    }
  };

  if (loading && !detail) {
    return (
      <Screen>
        <BackHeader title="Product" onBack={() => router.back()} />
        <LoadingState label="Loading product…" />
      </Screen>
    );
  }
  if (error && !detail) {
    return (
      <Screen>
        <BackHeader title="Product" onBack={() => router.back()} />
        <ErrorState message={error} onRetry={() => void load("initial")} />
      </Screen>
    );
  }
  if (!detail) return null;

  const symbol = "৳";
  const gallery = (detail.images || []).filter(Boolean);
  const stockValue =
    Number(costInfo?.cost ?? 0) * Number(detail.stockQuantity ?? 0);

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title={detail.name}
        subtitle={detail.sku || "No SKU"}
        onBack={() => router.back()}
        right={
          can("products.stock") ? (
            <Button label="Stock in/out" size="sm" variant="soft" icon={SlidersHorizontal} onPress={() => setStockOpen(true)} />
          ) : undefined
        }
      />

      <Card style={styles.card}>
        <View style={styles.rowTop}>
          <View style={styles.flex}>
            <Text style={styles.name}>{detail.name}</Text>
            <Text style={styles.meta}>{[detail.type, detail.status, detail.sku].filter(Boolean).join(" · ")}</Text>
          </View>
          <Badge label={detail.status || "publish"} tone={detail.status === "publish" ? "success" : "warning"} />
        </View>
        <InfoRow label="Price" value={formatMoney(detail.price, symbol)} />
        <InfoRow label="ERP stock" value={formatNumber(detail.stockQuantity ?? 0)} />
        <InfoRow label="Stock status" value={detail.stockStatus || "—"} />
        <InfoRow label="Low stock threshold" value={detail.lowStockAmount != null ? formatNumber(detail.lowStockAmount) : "—"} />
        <InfoRow label="Stock source" value="ERP (not WooCommerce)" />
        {costInfo ? (
          <>
            <InfoRow label="ERP cost" value={formatMoney(Number(costInfo.cost ?? 0), symbol)} />
            <InfoRow label="Stock value" value={formatMoney(stockValue, symbol)} />
            {costInfo.note ? <InfoRow label="Cost note" value={costInfo.note} /> : null}
            {costInfo.source ? <InfoRow label="Cost source" value={costInfo.source} /> : null}
          </>
        ) : (
          <InfoRow label="ERP cost" value="Not set" />
        )}
        <InfoRow label="Categories" value={detail.categories?.join(", ") || "—"} />
      </Card>

      {gallery.length > 0 ? (
        <Card style={styles.card}>
          <SectionTitle title="Gallery" subtitle={`${gallery.length} image(s)`} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.galleryRow}>
            {gallery.map((uri, index) => (
              <Image key={`${uri}-${index}`} source={{ uri }} style={styles.galleryImage} resizeMode="cover" />
            ))}
          </ScrollView>
        </Card>
      ) : null}

      {detail.categories && detail.categories.length > 0 ? (
        <ChipRow>
          {detail.categories.map((category) => (
            <Chip key={category} label={category} active={false} onPress={() => undefined} />
          ))}
        </ChipRow>
      ) : null}

      {detail.attributeOptions && detail.attributeOptions.length > 0 ? (
        <Card style={styles.card}>
          <SectionTitle title="Attributes" />
          {detail.attributeOptions.map((attribute) => (
            <InfoRow key={attribute.name} label={attribute.name} value={attribute.options.join(", ")} />
          ))}
        </Card>
      ) : null}

      {detail.variations && detail.variations.length > 0 ? (
        <Card style={styles.card}>
          <SectionTitle title="Variations" subtitle={`${detail.variations.length} variants`} />
          {detail.variations.map((variation, index) => (
            <View key={variation.id} style={[styles.variationRow, index > 0 && styles.borderTop]}>
              <View style={styles.flex}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {variation.attributes?.map((a) => `${a.name}: ${a.value}`).join(" · ") || `Variation #${variation.id}`}
                </Text>
                <Text style={styles.meta}>{variation.sku || "—"}</Text>
              </View>
              <View style={styles.variationRight}>
                <Text style={styles.amount}>{formatMoney(variation.price, symbol)}</Text>
                <Text style={styles.meta}>Stock {formatNumber(variation.stockQuantity ?? 0)}</Text>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      {detail.description || detail.shortDescription ? (
        <Card style={styles.card}>
          <SectionTitle title="Description" />
          <Text style={styles.body}>{detail.shortDescription || detail.description}</Text>
        </Card>
      ) : null}

      <Dialog
        visible={stockOpen}
        title="ERP stock adjustment"
        description="This updates ERP stock only. WooCommerce stock is never changed."
        onClose={() => setStockOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setStockOpen(false)} disabled={busy} />
            <Button label="Apply stock" onPress={() => void adjustStock()} loading={busy} disabled={busy} />
          </>
        }
      >
        <ChipRow>
          <Chip label="Stock in" active={direction === "in"} onPress={() => setDirection("in")} />
          <Chip label="Stock out" active={direction === "out"} onPress={() => setDirection("out")} />
        </ChipRow>
        <Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" placeholder="e.g. 10" />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { gap: spacing.md },
  rowTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  name: { color: colors.text, fontSize: 17, fontWeight: "700", fontFamily: typography.bold },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  variationRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingVertical: spacing.sm },
  variationRight: { alignItems: "flex-end", gap: 2 },
  borderTop: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  rowTitle: { color: colors.text, fontSize: 12.5, fontWeight: "600", fontFamily: typography.medium },
  amount: { color: colors.text, fontSize: 12.5, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
  body: { color: colors.textSecondary, fontSize: 12, lineHeight: 19, fontFamily: typography.body },
  galleryRow: { gap: spacing.md, paddingRight: spacing.md },
  galleryImage: {
    width: 210,
    height: 210,
    borderRadius: 16,
    backgroundColor: colors.surfaceMuted,
  },
});
