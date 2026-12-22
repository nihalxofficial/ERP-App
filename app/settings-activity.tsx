import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { CalendarDays, Download, History, RefreshCw } from "lucide-react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { exportCsv } from "@/lib/export-csv";
import { useAuth } from "@/lib/app-context";
import { formatDateTime, formatNumber, getErrorMessage } from "@/lib/format";
import type { ActivityResponse } from "@/lib/types";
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
  LoadingState,
  Screen,
  SearchInput,
  SectionTitle,
} from "@/components/ui";

const DOMAINS = [
  { value: "all", label: "All pages" },
  { value: "order", label: "Orders" },
  { value: "courier", label: "Courier" },
  { value: "product", label: "Inventory" },
  { value: "customer", label: "Customers" },
  { value: "expense", label: "Accounts" },
  { value: "employee", label: "Employees" },
  { value: "setting", label: "Settings" },
  { value: "report", label: "Reports" },
];

const ROLES = [
  { value: "all", label: "All roles" },
  { value: "admin", label: "Admin" },
  { value: "employee", label: "Employee" },
  { value: "user", label: "User" },
];

export default function ActivityScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [domain, setDomain] = useState("all");
  const [role, setRole] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [dateOpen, setDateOpen] = useState(false);
  const [dateDraft, setDateDraft] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ActivityResponse | null>(null);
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
      if (!isAdmin) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const query = new URLSearchParams({ domain, page: String(targetPage), limit: "30" });
        if (q) query.set("q", q);
        if (role !== "all") query.set("role", role);
        if (dateFilter) query.set("date", dateFilter);
        const result = await apiRequest<ActivityResponse>(`/activity?${query.toString()}`);
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load activity log."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [dateFilter, domain, isAdmin, q, role],
  );

  useEffect(() => {
    void load(page);
  }, [load, page]);

  if (!isAdmin) {
    return (
      <Screen>
        <BackHeader title="Activity log" onBack={() => router.back()} />
        <Card><EmptyState title="Admin only" description="Activity log is available to administrators." /></Card>
      </Screen>
    );
  }

  const items = data?.items || [];
  const exportCurrent = () => {
    void exportCsv(
      `activity-${domain}`,
      ["When", "Actor", "Role", "Action", "Entity", "Entity ID"],
      items.map((item) => [
        formatDateTime(item.createdAt),
        item.actor || "",
        item.actorRole || "",
        item.action,
        item.entity || "",
        item.entityId || "",
      ]),
    );
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(page, "refresh")}>
      <BackHeader
        title="Activity log"
        subtitle="Audit trail across every module"
        onBack={() => router.back()}
        right={<Button label="Refresh" size="sm" variant="secondary" icon={RefreshCw} onPress={() => void load(page, "refresh")} />}
      />
      <SearchInput value={search} onChangeText={setSearch} placeholder="Action, actor, entity…" />
      <ChipRow>
        {DOMAINS.map((option) => (
          <Chip key={option.value} label={option.label} active={domain === option.value} onPress={() => { setDomain(option.value); setPage(1); }} />
        ))}
      </ChipRow>
      <ChipRow>
        {ROLES.map((option) => (
          <Chip key={option.value} label={option.label} active={role === option.value} onPress={() => { setRole(option.value); setPage(1); }} />
        ))}
      </ChipRow>
      <View style={styles.dateRow}>
        <Button
          label={dateFilter || "All dates"}
          size="sm"
          variant="secondary"
          icon={CalendarDays}
          onPress={() => {
            setDateDraft(dateFilter);
            setDateOpen(true);
          }}
        />
        {dateFilter ? (
          <Button label="Clear date" size="sm" variant="ghost" onPress={() => { setDateFilter(""); setPage(1); }} />
        ) : null}
      </View>

      <SectionTitle
        title="Audit entries"
        subtitle={data ? `${formatNumber(data.totalResults)} entries` : undefined}
        icon={History}
        tone="primary"
        action={<Button label="Export" size="sm" variant="secondary" icon={Download} onPress={exportCurrent} disabled={items.length === 0} />}
      />
      {loading && !data ? <LoadingState label="Loading activity…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load(page)} /> : null}
      {error && data ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
      {data && items.length === 0 && !loading ? (
        <Card><EmptyState title="No activity found" description="Try another search or page filter." /></Card>
      ) : null}

      {items.length > 0 ? (
        <View style={styles.list}>
          {items.map((item) => (
            <Card key={item.id} style={styles.card}>
              <View style={styles.rowTop}>
                <Text style={styles.action} numberOfLines={2}>{item.action}</Text>
                {item.actorRole ? <Badge label={item.actorRole} tone={item.actorRole === "admin" ? "primary" : "info"} /> : null}
              </View>
              <Text style={styles.meta} numberOfLines={2}>
                {[item.actor || "System", item.entity ? `${item.entity}${item.entityId ? ` #${item.entityId}` : ""}` : ""].filter(Boolean).join(" · ")}
              </Text>
              <Text style={styles.time}>{formatDateTime(item.createdAt)}</Text>
            </Card>
          ))}
        </View>
      ) : null}

      {data && data.totalPages > 1 ? (
        <View style={styles.pagination}>
          <Button label="Previous" variant="secondary" size="sm" disabled={page <= 1 || loading} onPress={() => setPage((p) => Math.max(1, p - 1))} />
          <Text style={styles.pageLabel}>{data.page} / {data.totalPages}</Text>
          <Button label="Next" variant="secondary" size="sm" disabled={page >= data.totalPages || loading} onPress={() => setPage((p) => p + 1)} />
        </View>
      ) : null}

      <Dialog
        visible={dateOpen}
        title="Filter by date"
        description="Enter a single date in YYYY-MM-DD format."
        onClose={() => setDateOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setDateOpen(false)} />
            <Button
              label="Apply date"
              onPress={() => {
                setDateFilter(dateDraft.trim());
                setPage(1);
                setDateOpen(false);
              }}
            />
          </>
        }
      >
        <Field label="Date" value={dateDraft} onChangeText={setDateDraft} placeholder="YYYY-MM-DD" />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  dateRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" },
  card: { gap: spacing.xs },
  rowTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  action: { color: colors.text, fontSize: 12.5, fontWeight: "600", fontFamily: typography.medium, flex: 1 },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  time: { color: colors.textMuted, fontSize: 10, fontFamily: typography.mono },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  pageLabel: { color: colors.textSecondary, fontSize: 12, fontFamily: typography.mono },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: radii.md, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
