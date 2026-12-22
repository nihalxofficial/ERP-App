import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Pencil, RefreshCw, Trash2, Users } from "lucide-react-native";
import { colors, radii, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { formatDate, formatNumber, getErrorMessage } from "@/lib/format";
import type { UserRow, UsersResponse } from "@/lib/types";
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
  InfoRow,
  LoadingState,
  Screen,
  SearchInput,
  SectionTitle,
} from "@/components/ui";
import { StatTile } from "@/components/StatTile";

const ROLES = [
  { value: "all", label: "All roles" },
  { value: "admin", label: "Admin" },
  { value: "employee", label: "Employee" },
  { value: "user", label: "User" },
];
const STATUSES = [
  { value: "all", label: "All status" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
];
const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "role-asc", label: "Role" },
];

export default function EmployeesScreen() {
  const router = useRouter();
  const { user, can } = useAuth();
  const isAdmin = user?.role === "admin";
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<UsersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editUser, setEditUser] = useState<UserRow | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    department: "",
    designation: "",
    employeeCode: "",
    status: "active",
    role: "employee",
  });
  const [saving, setSaving] = useState(false);
  const [deleteUser, setDeleteUser] = useState<UserRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (targetPage: number, mode: "initial" | "refresh" = "initial") => {
      if (!user) return;
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const query = new URLSearchParams({ role, status, sort, page: String(targetPage) });
        if (q) query.set("q", q);
        const result = await apiRequest<UsersResponse>(`/users?${query.toString()}`);
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load employees."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [q, role, sort, status, user],
  );

  useEffect(() => {
    void load(page);
  }, [load, page]);

  if (!user) return null;

  const openEdit = (target: UserRow) => {
    setEditUser(target);
    setEditForm({
      name: target.name || "",
      phone: target.phone || "",
      department: target.department || "",
      designation: target.designation || "",
      employeeCode: target.employeeCode || "",
      status: target.status || "active",
      role: target.role === "user" ? "user" : "employee",
    });
  };

  const saveEdit = async () => {
    if (!editUser) return;
    if (!editForm.name.trim()) {
      showToast("Name is required.", "error");
      return;
    }
    setSaving(true);
    try {
      await apiRequest(`/users/${editUser.id}`, {
        method: "PATCH",
        body: {
          name: editForm.name.trim(),
          phone: editForm.phone.trim() || undefined,
          department: editForm.department.trim() || undefined,
          designation: editForm.designation.trim() || undefined,
          employeeCode: editForm.employeeCode.trim() || undefined,
          status: editForm.status,
        },
      });
      if (
        editUser.role !== "admin" &&
        editUser.id !== user.id &&
        editForm.role !== editUser.role
      ) {
        await apiRequest(`/users/${editUser.id}/role`, {
          method: "PATCH",
          body: { role: editForm.role },
        });
      }
      showToast("Employee updated.", "success");
      setEditUser(null);
      await load(page, "refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not update employee."), "error");
    } finally {
      setSaving(false);
    }
  };

  const removeUser = async () => {
    if (!deleteUser) return;
    setDeleting(true);
    try {
      await apiRequest(`/users/${deleteUser.id}`, { method: "DELETE" });
      showToast("Account deleted.", "success");
      setDeleteUser(null);
      await load(page, "refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not delete account."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const setField = (key: keyof typeof editForm, value: string) =>
    setEditForm((current) => ({ ...current, [key]: value }));

  const canChangeRole = editUser && editUser.role !== "admin" && editUser.id !== user.id;

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load(page, "refresh")}>
      <BackHeader
        title="Employees"
        subtitle="Accounts, roles and access"
        onBack={() => router.back()}
        right={<Button label="Refresh" size="sm" variant="secondary" icon={RefreshCw} onPress={() => void load(page, "refresh")} />}
      />
      <SearchInput value={search} onChangeText={setSearch} placeholder="Name, email, phone, code…" />
      <ChipRow>
        {ROLES.map((option) => (
          <Chip key={option.value} label={option.label} active={role === option.value} onPress={() => { setRole(option.value); setPage(1); }} />
        ))}
      </ChipRow>
      <ChipRow>
        {STATUSES.map((option) => (
          <Chip key={option.value} label={option.label} active={status === option.value} onPress={() => { setStatus(option.value); setPage(1); }} />
        ))}
        {SORTS.map((option) => (
          <Chip key={option.value} label={option.label} active={sort === option.value} onPress={() => { setSort(option.value); setPage(1); }} />
        ))}
      </ChipRow>

      {data?.stats ? (
        <View style={styles.statsRow}>
          <StatTile label="Total" value={formatNumber(data.stats.total)} />
          <StatTile label="Admins" value={formatNumber(data.stats.admins)} />
          <StatTile label="Employees" value={formatNumber(data.stats.employees)} />
          <StatTile label="Suspended" value={formatNumber(data.stats.suspended)} />
        </View>
      ) : null}

      <SectionTitle title="Team" subtitle={data ? `${formatNumber(data.totalResults)} accounts` : undefined} icon={Users} tone="primary" />
      {loading && !data ? <LoadingState label="Loading employees…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load(page)} /> : null}
      {error && data ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
      {data && data.users.length === 0 && !loading ? (
        <Card><EmptyState title="No employees found" /></Card>
      ) : null}

      {data && data.users.length > 0 ? (
        <View style={styles.list}>
          {data.users.map((employee) => {
            const locked = employee.role === "admin" || employee.id === user.id;
            return (
              <Card key={employee.id} style={styles.card}>
                <View style={styles.rowTop}>
                  <View style={styles.flex}>
                    <Text style={styles.name} numberOfLines={1}>{employee.name}</Text>
                    <Text style={styles.meta} numberOfLines={1}>{employee.email}</Text>
                  </View>
                  <Badge label={employee.role} tone={employee.role === "admin" ? "primary" : employee.role === "employee" ? "info" : "neutral"} />
                </View>
                <View style={styles.rowBottom}>
                  <Text style={styles.meta} numberOfLines={1}>
                    {[employee.phone, employee.department, employee.designation].filter(Boolean).join(" · ") || "No profile details"}
                  </Text>
                  <Badge label={employee.status} tone={toneForStatus(employee.status)} />
                </View>
                <InfoRow label="Assignments" value={`${employee.orderAssignments ?? 0} orders · ${employee.customerAssignments ?? 0} customers`} />
                <InfoRow label="Joined" value={employee.createdAt ? formatDate(employee.createdAt) : "—"} />
                {isAdmin ? (
                  <View style={styles.actionsRow}>
                    <Button label="Edit" size="sm" variant="secondary" icon={Pencil} onPress={() => openEdit(employee)} />
                    {!locked ? (
                      <Button label="Delete" size="sm" variant="ghost" icon={Trash2} onPress={() => setDeleteUser(employee)} />
                    ) : null}
                  </View>
                ) : null}
              </Card>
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

      <Dialog
        visible={Boolean(editUser)}
        title={`Edit ${editUser?.name || "employee"}`}
        description="Update profile details, account status and role."
        onClose={() => setEditUser(null)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setEditUser(null)} disabled={saving} />
            <Button label="Save changes" onPress={() => void saveEdit()} loading={saving} disabled={saving} />
          </>
        }
      >
        <Field label="Name" value={editForm.name} onChangeText={(v) => setField("name", v)} />
        <Field label="Phone" value={editForm.phone} onChangeText={(v) => setField("phone", v)} keyboardType="phone-pad" />
        <Field label="Department" value={editForm.department} onChangeText={(v) => setField("department", v)} />
        <Field label="Designation" value={editForm.designation} onChangeText={(v) => setField("designation", v)} />
        <Field label="Employee code" value={editForm.employeeCode} onChangeText={(v) => setField("employeeCode", v)} />
        <Text style={styles.label}>Status</Text>
        <ChipRow>
          <Chip label="Active" active={editForm.status === "active"} onPress={() => setField("status", "active")} />
          <Chip label="Suspended" active={editForm.status === "suspended"} onPress={() => setField("status", "suspended")} />
        </ChipRow>
        {canChangeRole ? (
          <>
            <Text style={styles.label}>Role</Text>
            <ChipRow>
              <Chip label="User (no dashboard)" active={editForm.role === "user"} onPress={() => setField("role", "user")} />
              <Chip label="Employee" active={editForm.role === "employee"} onPress={() => setField("role", "employee")} />
            </ChipRow>
          </>
        ) : null}
      </Dialog>

      <Dialog
        visible={Boolean(deleteUser)}
        title="Delete account?"
        description={`Delete ${deleteUser?.name || "this account"} with credentials, sessions, permissions, store access, tasks and assignments? This cannot be undone.`}
        onClose={() => setDeleteUser(null)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setDeleteUser(null)} disabled={deleting} />
            <Button label="Delete account" variant="danger" onPress={() => void removeUser()} loading={deleting} disabled={deleting} />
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
  card: { gap: spacing.sm },
  rowTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: spacing.md },
  rowBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  name: { color: colors.text, fontSize: 13.5, fontWeight: "700", fontFamily: typography.bold },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body, flexShrink: 1 },
  actionsRow: { flexDirection: "row", gap: spacing.sm, flexWrap: "wrap", marginTop: 4 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: "500", fontFamily: typography.medium },
  pagination: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.md },
  pageLabel: { color: colors.textSecondary, fontSize: 12, fontFamily: typography.mono },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: radii.md, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
