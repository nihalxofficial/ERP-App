import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Download, Plus, ReceiptText, Trash2 } from "lucide-react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { exportCsv } from "@/lib/export-csv";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { formatDate, formatMoney, todayKey, getErrorMessage } from "@/lib/format";
import type { ExpenseCategory, ExpenseItem, ExpensesResponse } from "@/lib/types";
import {
  BackHeader,
  Button,
  Card,
  Chip,
  ChipRow,
  Dialog,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  Screen,
  SectionTitle,
} from "@/components/ui";
import { StatTile } from "@/components/StatTile";

export default function ExpensesScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const canEdit = can("accounts.edit");
  const [data, setData] = useState<ExpensesResponse | null>(null);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    date: todayKey(),
    category: "Misc",
    customCategory: "",
    amount: "",
    paymentMethod: "",
    referenceId: "",
    note: "",
  });
  const [deleteTarget, setDeleteTarget] = useState<ExpenseItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!can("accounts.view")) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [expensesData, categoryData] = await Promise.all([
          apiRequest<ExpensesResponse>("/expenses"),
          apiRequest<ExpenseCategory[]>("/expenses/categories"),
        ]);
        setData(expensesData);
        setCategories(Array.isArray(categoryData) ? categoryData : []);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load expenses."));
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

  if (!can("accounts.view")) {
    return (
      <Screen>
        <BackHeader title="Expenses" onBack={() => router.back()} />
        <Card><EmptyState title="Accounts access required" /></Card>
      </Screen>
    );
  }

  const setField = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const saveExpense = async () => {
    const category =
      form.category === "__custom__" ? form.customCategory.trim() : form.category;
    const amount = Number(form.amount);
    if (!category) {
      showToast("Category is required.", "error");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Amount must be greater than zero.", "error");
      return;
    }
    if (category.toLowerCase() === "refund" && !form.referenceId.trim()) {
      showToast("Reference ID is required for refund expenses.", "error");
      return;
    }
    setSaving(true);
    try {
      if (form.category === "__custom__") {
        await apiRequest("/expenses/categories", {
          method: "POST",
          body: { name: category },
        });
      }
      await apiRequest("/expenses", {
        method: "POST",
        body: {
          date: form.date.trim() || todayKey(),
          category,
          amount,
          paymentMethod: form.paymentMethod.trim() || undefined,
          referenceId: form.referenceId.trim() || undefined,
          note: form.note.trim() || undefined,
        },
      });
      showToast("Expense added.", "success");
      setAddOpen(false);
      setForm({
        date: todayKey(),
        category: "Misc",
        customCategory: "",
        amount: "",
        paymentMethod: "",
        referenceId: "",
        note: "",
      });
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not add expense."), "error");
    } finally {
      setSaving(false);
    }
  };

  const deleteExpense = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/expenses/${deleteTarget.id}`, { method: "DELETE" });
      showToast("Expense deleted.", "success");
      setDeleteTarget(null);
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not delete expense."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const symbol = "৳";
  const items = data?.items || [];
  const exportCurrent = () => {
    void exportCsv(
      "expenses",
      ["Date", "Category", "Amount", "Payment Method", "Reference", "Note", "Added By"],
      items.map((item) => [
        item.date,
        item.category,
        item.amount,
        item.paymentMethod || "",
        item.referenceId || "",
        item.note || "",
        item.createdBy || "",
      ]),
    );
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader
        title="Expenses"
        subtitle="Expense entries and return charges"
        onBack={() => router.back()}
        right={canEdit ? <Button label="Add expense" size="sm" icon={Plus} onPress={() => setAddOpen(true)} /> : undefined}
      />

      {loading && !data ? <LoadingState label="Loading expenses…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {error && data ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}

      {data ? (
        <View style={styles.statsRow}>
          <StatTile label="Total expenses" value={formatMoney(data.totalAmount, symbol)} />
          <StatTile label="Entries" value={String(items.length)} />
          <StatTile label="Categories" value={String(categories.length)} />
        </View>
      ) : null}

      <SectionTitle
        title="Expense entries"
        icon={ReceiptText}
        tone="danger"
        subtitle={`${items.length} entries`}
        action={<Button label="Export" size="sm" variant="secondary" icon={Download} onPress={exportCurrent} disabled={items.length === 0} />}
      />
      {!loading && items.length === 0 ? (
        <Card><EmptyState title="No expenses yet" description="Add an expense to start tracking costs." /></Card>
      ) : null}

      {items.length > 0 ? (
        <View style={styles.list}>
          {items.map((item) => (
            <Card key={item.id} style={styles.itemCard}>
              <View style={styles.rowTop}>
                <View style={styles.flex}>
                  <Text style={styles.title} numberOfLines={1}>{item.category}</Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {formatDate(item.date)}
                    {item.paymentMethod ? ` · ${item.paymentMethod}` : ""}
                    {item.referenceId ? ` · Ref ${item.referenceId}` : ""}
                  </Text>
                </View>
                <Text style={styles.amount}>{formatMoney(item.amount, symbol)}</Text>
              </View>
              {item.note ? <Text style={styles.note} numberOfLines={3}>{item.note}</Text> : null}
              <View style={styles.rowBottom}>
                <Text style={styles.meta} numberOfLines={1}>By {item.createdBy || "—"}</Text>
                {canEdit ? (
                  <Pressable onPress={() => setDeleteTarget(item)} accessibilityLabel="Delete expense" style={styles.deleteButton}>
                    <Trash2 size={14} color={colors.danger} strokeWidth={1.5} />
                    <Text style={styles.deleteText}>Delete</Text>
                  </Pressable>
                ) : null}
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      <Dialog
        visible={addOpen}
        title="Add expense"
        description="Record a store expense. Refund expenses need a reference ID."
        onClose={() => setAddOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setAddOpen(false)} disabled={saving} />
            <Button label="Save expense" onPress={() => void saveExpense()} loading={saving} disabled={saving} />
          </>
        }
      >
        <Field label="Date" value={form.date} onChangeText={(value) => setField("date", value)} placeholder="YYYY-MM-DD" />
        <Text style={styles.label}>Category</Text>
        <ChipRow>
          {categories.map((category) => (
            <Chip key={category.id} label={category.name} active={form.category === category.name} onPress={() => setField("category", category.name)} />
          ))}
          <Chip label="+ New category" active={form.category === "__custom__"} onPress={() => setField("category", "__custom__")} />
        </ChipRow>
        {form.category === "__custom__" ? (
          <Field label="New category name" value={form.customCategory} onChangeText={(value) => setField("customCategory", value)} placeholder="Category name" />
        ) : null}
        <Field label="Amount" value={form.amount} onChangeText={(value) => setField("amount", value)} keyboardType="decimal-pad" placeholder="0" />
        <Field label="Payment method" value={form.paymentMethod} onChangeText={(value) => setField("paymentMethod", value)} placeholder="Cash, bKash, Bank" />
        <Field label="Reference ID" value={form.referenceId} onChangeText={(value) => setField("referenceId", value)} placeholder="Required for Refund" />
        <Field label="Note" value={form.note} onChangeText={(value) => setField("note", value)} placeholder="Optional note" multiline />
      </Dialog>

      <Dialog
        visible={Boolean(deleteTarget)}
        title="Delete expense?"
        description="This deletes the expense permanently."
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setDeleteTarget(null)} disabled={deleting} />
            <Button label="Delete" variant="danger" onPress={() => void deleteExpense()} loading={deleting} disabled={deleting} />
          </>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  list: { gap: spacing.md },
  itemCard: { gap: spacing.sm },
  rowTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  rowBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  title: { color: colors.text, fontSize: 13, fontWeight: "700", fontFamily: typography.bold },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  note: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, fontFamily: typography.body },
  amount: { color: colors.text, fontSize: 13, fontWeight: "700", fontFamily: typography.bold, fontVariant: ["tabular-nums"] },
  deleteButton: { flexDirection: "row", alignItems: "center", gap: 4, padding: 4 },
  deleteText: { color: colors.danger, fontSize: 11, fontWeight: "600", fontFamily: typography.medium },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: "500", fontFamily: typography.medium },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: radii.md, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
