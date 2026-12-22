import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Tags } from "lucide-react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { getErrorMessage } from "@/lib/format";
import type { ProductCategory } from "@/lib/types";
import {
  BackHeader,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";

export default function ProductCategoriesScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("products.view")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const data = await apiRequest<ProductCategory[]>("/products/categories");
        setCategories(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load categories."));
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

  if (!can("products.view")) {
    return (
      <Screen>
        <BackHeader title="Categories" onBack={() => router.back()} />
        <Card><EmptyState title="Products access required" /></Card>
      </Screen>
    );
  }

  const parentName = (parentId?: number) =>
    parentId ? categories.find((c) => c.id === parentId)?.name || `#${parentId}` : "Top level";

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title="Product categories"
        subtitle="WooCommerce categories (read-only)"
        onBack={() => router.back()}
      />
      <SectionTitle title="Categories" subtitle={`${categories.length} categories`} icon={Tags} tone="violet" />
      {loading && categories.length === 0 ? <LoadingState label="Loading categories…" /> : null}
      {error && categories.length === 0 ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {!loading && !error && categories.length === 0 ? (
        <Card><EmptyState title="No categories" /></Card>
      ) : null}
      {categories.length > 0 ? (
        <Card style={styles.card}>
          {categories.map((category, index) => (
            <View key={category.id} style={[styles.row, index > 0 && styles.borderTop]}>
              <View style={styles.flex}>
                <Text style={styles.name} numberOfLines={1}>{category.name}</Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {category.slug || "—"} · Parent: {parentName(category.parent)}
                </Text>
              </View>
              <View style={styles.countBox}>
                <Text style={styles.count}>{category.count ?? 0}</Text>
                <Text style={styles.meta}>products</Text>
              </View>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { padding: 0, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  borderTop: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  name: { color: colors.text, fontSize: 13.5, fontWeight: "600", fontFamily: typography.medium },
  meta: { color: colors.textMuted, fontSize: 11, marginTop: 2, fontFamily: typography.body },
  countBox: {
    alignItems: "center",
    minWidth: 56,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  count: { color: colors.text, fontSize: 13, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
});
