import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Boxes, Download, RefreshCw } from "lucide-react-native";
import { colors, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { exportCsv } from "@/lib/export-csv";
import { useAuth } from "@/lib/app-context";
import { formatMoney, formatNumber, getErrorMessage } from "@/lib/format";
import type { ProductsResponse } from "@/lib/types";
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
  SearchInput,
  SectionTitle,
} from "@/components/ui";
import { AppHeader } from "@/components/AppHeader";
import { StatTile } from "@/components/StatTile";

const STOCKS = [
  { value: "all", label: "All stock" },
  { value: "instock", label: "In stock" },
  { value: "low", label: "Low stock" },
  { value: "outofstock", label: "Out of stock" },
];
const TYPES = [
  { value: "all", label: "All types" },
  { value: "simple", label: "Simple" },
  { value: "variable", label: "Variable" },
];
const SORTS = [
  { value: "date-desc", label: "Newest" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "price-asc", label: "Price low" },
  { value: "price-desc", label: "Price high" },
];

export default function ProductsScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [stock, setStock] = useState("all");
  const [type, setType] = useState("all");
  const [sort, setSort] = useState("date-desc");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (targetPage: number, mode: "initial" | "refresh" = "initial") => {
      if (!can("products.view")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const query = new URLSearchParams({ stock, type, sort, page: String(targetPage) });
        if (q) query.set("q", q);
        const result = await apiRequest<ProductsResponse>(`/products?${query.toString()}`);
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load products."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [can, q, sort, stock, type],
  );

  useEffect(() => {
    void load(page);
  }, [load, page]);

  if (!can("products.view")) {
    return (
      <Screen>
        <AppHeader title="Products" />
        <Card><EmptyState title="Products access required" /></Card>
      </Screen>
    );
  }

  const symbol = data?.currencySymbol || "৳";
  const exportCurrent = () => {
    if (!data) return;
    void exportCsv(
      `products-${stock}-${type}`,
      ["ID", "Name", "SKU", "Type", "Status", "Price", "Stock", "Stock Status", "Low Stock", "Variations"],
      data.products.map((product) => [
        product.id,
        product.name,
        product.sku || "",
        product.type || "",
        product.status || "",
        product.price ?? "",
        product.stockQuantity ?? 0,
        product.stockStatus || "",
        product.lowStockAmount ?? "",
        product.variationCount ?? 0,
      ]),
    );
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(page, "refresh")}>
      <AppHeader title="Products" subtitle="Read-only WooCommerce catalog with ERP stock" />
      <SearchInput value={search} onChangeText={setSearch} placeholder="Product name or SKU…" />
      <ChipRow>
        {STOCKS.map((option) => (
          <Chip key={option.value} label={option.label} active={stock === option.value} onPress={() => { setStock(option.value); setPage(1); }} />
        ))}
      </ChipRow>
      <ChipRow>
        {TYPES.map((option) => (
          <Chip key={option.value} label={option.label} active={type === option.value} onPress={() => { setType(option.value); setPage(1); }} />
        ))}
        {SORTS.map((option) => (
          <Chip key={option.value} label={option.label} active={sort === option.value} onPress={() => { setSort(option.value); setPage(1); }} />
        ))}
      </ChipRow>

      {data?.stats ? (
        <View style={styles.statsRow}>
          <StatTile label="Total products" value={formatNumber(data.stats.total)} />
          <StatTile label="In stock" value={formatNumber(data.stats.inStock)} />
          <StatTile label="Out of stock" value={formatNumber(data.stats.outOfStock)} />
          <StatTile label="Variable" value={formatNumber(data.stats.variable)} />
        </View>
      ) : null}

      <SectionTitle
        title="Products"
        subtitle={data ? `${formatNumber(data.totalResults)} products` : undefined}
        icon={Boxes}
        tone="violet"
        action={
          <View style={styles.headerActions}>
            <Button label="Export" size="sm" variant="secondary" icon={Download} onPress={exportCurrent} disabled={!data || data.products.length === 0} />
            <Button label="Categories" size="sm" variant="secondary" onPress={() => router.push("/product-categories")} />
            <Button label="Refresh" size="sm" variant="secondary" icon={RefreshCw} onPress={() => void load(page, "refresh")} />
          </View>
        }
      />

      {loading && !data ? <LoadingState label="Loading products…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load(page)} /> : null}
      {error && data ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
      {data && data.products.length === 0 && !loading ? (
        <Card><EmptyState title="No products found" description="Try another search or filter." /></Card>
      ) : null}

      {data && data.products.length > 0 ? (
        <View style={styles.list}>
          {data.products.map((product) => {
            const stockQty = product.stockQuantity ?? 0;
            const low =
              product.stockStatus === "outofstock" || stockQty <= 0
                ? "danger"
                : product.lowStockAmount != null && stockQty <= product.lowStockAmount
                  ? "warning"
                  : "success";
            return (
              <Pressable
                key={product.id}
                onPress={() => router.push(`/product/${product.id}`)}
                accessibilityRole="button"
                style={({ pressed }) => [pressed && { opacity: 0.86 }]}
              >
                <Card style={styles.productCard}>
                  <View style={styles.rowTop}>
                    <View style={styles.flex}>
                      <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
                      <Text style={styles.meta} numberOfLines={1}>
                        {product.sku || "No SKU"} · {product.type || "simple"}
                      </Text>
                    </View>
                    <Badge
                      label={product.stockStatus === "outofstock" ? "Out" : `${formatNumber(stockQty)} in stock`}
                      tone={low}
                    />
                  </View>
                  <View style={styles.rowBottom}>
                    <Text style={styles.meta} numberOfLines={1}>
                      {product.attributes?.length ? product.attributes.join(" · ") : `${product.variationCount ?? 0} variation(s)`}
                    </Text>
                    <Text style={styles.price}>{formatMoney(product.price, symbol)}</Text>
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {data && data.totalPages > 1 ? (
        <View style={styles.pagination}>
          <Button label="Previous" variant="secondary" size="sm" disabled={page <= 1 || loading} onPress={() => setPage((p) => Math.max(1, p - 1))} />
          <Text style={styles.pageLabel}>{data.page} / {data.totalPages}</Text>
          <Button label="Next" variant="secondary" size="sm" disabled={page >= data.totalPages || loading} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  headerActions: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" },
  list: { gap: spacing.md },
  productCard: { gap: spacing.sm },
  rowTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  rowBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  name: { color: colors.text, fontSize: 13.5, fontWeight: "700", fontFamily: typography.bold },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body, flexShrink: 1 },
  price: { color: colors.text, fontSize: 13, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  pageLabel: { color: colors.textSecondary, fontSize: 12, fontFamily: typography.mono },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: 12, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
