import React, { useCallback, useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CalendarCheck, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, Download, ListTodo, Users } from "lucide-react-native";
import { colors, labelize, spacing, toneForStatus, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { exportCsv, shareCsvText } from "@/lib/export-csv";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { formatTime, getErrorMessage, todayKey } from "@/lib/format";
import type { AttendanceResponse, AttendanceRow, EmployeeTask } from "@/lib/types";
import {
  Badge,
  Button,
  Card,
  CheckBox,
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
import { AppHeader } from "@/components/AppHeader";

const TASK_FILTERS = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "done", label: "Done" },
];

export default function AttendanceScreen() {
  const { user } = useAuth();
  const [dateKey, setDateKey] = useState(() => todayKey());
  const isToday = dateKey === todayKey();
  const [attendance, setAttendance] = useState<AttendanceResponse | null>(null);
  const [tasks, setTasks] = useState<EmployeeTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAttendance, setBusyAttendance] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<number | null>(null);
  const [taskFilter, setTaskFilter] = useState("all");
  const [dateOpen, setDateOpen] = useState(false);
  const [dateDraft, setDateDraft] = useState("");
  const [rangeOpen, setRangeOpen] = useState(false);
  const [rangeFrom, setRangeFrom] = useState("");
  const [rangeTo, setRangeTo] = useState("");
  const [exportingRange, setExportingRange] = useState(false);

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [attendanceData, taskData] = await Promise.all([
          apiRequest<AttendanceResponse>(`/users/attendance?dateKey=${dateKey}`),
          apiRequest<EmployeeTask[]>(`/users/tasks?date=${dateKey}`),
        ]);
        setAttendance(attendanceData);
        setTasks(Array.isArray(taskData) ? taskData : []);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load attendance."));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [dateKey],
  );

  useEffect(() => {
    void load("initial");
  }, [load]);

  const items = attendance?.items || [];
  const ownAttendance = items.find((item) => item.userId === user?.id) || null;
  const canToggleTask = (task: EmployeeTask) =>
    user?.role === "admin" || task.userId === user?.id;
  const visibleTasks = useMemo(() => {
    const base =
      user?.role === "admin" ? tasks : tasks.filter((task) => task.userId === user?.id);
    if (taskFilter === "done") return base.filter((task) => task.status === "done");
    if (taskFilter === "open") return base.filter((task) => task.status !== "done");
    return base;
  }, [tasks, taskFilter, user?.id, user?.role]);

  const shiftDay = (delta: number) => {
    const [year, month, day] = dateKey.split("-").map(Number);
    const shifted = new Date(Date.UTC(year, month - 1, day + delta));
    setDateKey(shifted.toISOString().slice(0, 10));
  };

  const markAttendance = async (action: "check-in" | "check-out", userId?: string) => {
    setBusyAttendance(true);
    setActionError(null);
    try {
      await apiRequest(`/users/attendance/${action}`, {
        method: "POST",
        body: userId ? { userId } : {},
      });
      await load("refresh");
    } catch (err) {
      setActionError(getErrorMessage(err, "Could not update attendance."));
    } finally {
      setBusyAttendance(false);
    }
  };

  const toggleTask = async (task: EmployeeTask) => {
    if (!canToggleTask(task)) return;
    setBusyTaskId(task.id);
    setActionError(null);
    try {
      const nextStatus = task.status === "done" ? "todo" : "done";
      await apiRequest(`/users/tasks/${task.id}/status`, {
        method: "PATCH",
        body: { status: nextStatus },
      });
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? { ...item, status: nextStatus } : item,
        ),
      );
    } catch (err) {
      setActionError(getErrorMessage(err, "Could not update task."));
    } finally {
      setBusyTaskId(null);
    }
  };

  const attendanceAction = () => {
    if (!ownAttendance || !ownAttendance.checkIn) {
      return (
        <Button
          label="Check in"
          onPress={() => void markAttendance("check-in")}
          loading={busyAttendance}
          disabled={busyAttendance}
          icon={Clock}
        />
      );
    }
    if (!ownAttendance.checkOut) {
      return (
        <Button
          label="Check out"
          variant="secondary"
          onPress={() => void markAttendance("check-out")}
          loading={busyAttendance}
          disabled={busyAttendance}
          icon={CheckCircle2}
        />
      );
    }
    return (
      <Badge
        label={`Checked out · ${formatTime(ownAttendance.checkOut)}`}
        tone="success"
      />
    );
  };

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <AppHeader title="Attendance" subtitle={`Tasks for ${dateKey}`} />

      {actionError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{actionError}</Text>
        </View>
      ) : null}

      <View style={styles.dateRow}>
        <Button label="Prev" size="sm" variant="secondary" icon={ChevronLeft} onPress={() => shiftDay(-1)} />
        <Text style={styles.dateLabel}>{dateKey}{isToday ? " · Today" : ""}</Text>
        <Button label="Next" size="sm" variant="secondary" icon={ChevronRight} onPress={() => shiftDay(1)} disabled={isToday} />
      </View>
      <View style={styles.rangeRow}>
        <Button
          label="Pick date"
          size="sm"
          variant="secondary"
          icon={CalendarDays}
          onPress={() => {
            setDateDraft(dateKey);
            setDateOpen(true);
          }}
        />
        <Button
          label="Export day CSV"
          size="sm"
          variant="secondary"
          icon={Download}
          disabled={items.length === 0}
          onPress={() =>
            void exportCsv(
              `attendance-${dateKey}`,
              ["Date", "Employee", "Check In", "Check Out", "Status", "Note"],
              items.map((record) => [
                record.dateKey,
                record.user?.name || record.userId,
                record.checkIn ? formatTime(record.checkIn) : "",
                record.checkOut ? formatTime(record.checkOut) : "",
                record.status,
                record.note || "",
              ]),
            )
          }
        />
        <Button
          label="Export range"
          size="sm"
          variant="secondary"
          icon={Download}
          onPress={() => {
            setRangeFrom(dateKey);
            setRangeTo(dateKey);
            setRangeOpen(true);
          }}
        />
      </View>

      <Card style={styles.card}>
        <SectionTitle title="Today" subtitle={dateKey} icon={CalendarCheck} tone="primary" />
        <View style={styles.attendanceHeader}>
          <View style={styles.flex}>
            <Text style={styles.statusLine}>
              {ownAttendance?.checkIn
                ? `Checked in at ${formatTime(ownAttendance.checkIn)}`
                : "Not checked in yet"}
            </Text>
            {ownAttendance?.checkOut ? (
              <Text style={styles.meta}>
                Checked out at {formatTime(ownAttendance.checkOut)}
              </Text>
            ) : null}
          </View>
          {ownAttendance ? (
            <Badge
              label={labelize(ownAttendance.status)}
              tone={toneForStatus(ownAttendance.status)}
            />
          ) : (
            <Badge label="Absent" tone="neutral" />
          )}
        </View>
        <View style={styles.attendanceActions}>
          {isToday ? attendanceAction() : <Badge label="View only — check in/out is for today" tone="neutral" />}
        </View>
      </Card>

      {loading && !attendance ? <LoadingState label="Loading attendance…" /> : null}
      {error && !attendance ? (
        <ErrorState message={error} onRetry={() => void load("initial")} />
      ) : null}
      {error && attendance ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {user?.role === "admin" && items.length > 0 ? (
        <View style={styles.section}>
          <SectionTitle
            title="Team attendance"
            subtitle={`${items.length} records`}
            icon={Users}
            tone="courier"
          />
          <Card style={styles.listCard}>
            {items.map((record: AttendanceRow, index) => (
              <View
                key={record.id}
                style={[styles.row, index > 0 && styles.rowBorder]}
              >
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>
                    {record.user?.name || record.userId}
                  </Text>
                  <Text style={styles.meta}>
                    In {record.checkIn ? formatTime(record.checkIn) : "—"} · Out{" "}
                    {record.checkOut ? formatTime(record.checkOut) : "—"}
                  </Text>
                </View>
                <Badge
                  label={labelize(record.status)}
                  tone={toneForStatus(record.status)}
                />
                {isToday && !record.checkIn ? (
                  <Button
                    label="In"
                    size="sm"
                    variant="secondary"
                    disabled={busyAttendance}
                    onPress={() => void markAttendance("check-in", record.userId)}
                  />
                ) : isToday && !record.checkOut ? (
                  <Button
                    label="Out"
                    size="sm"
                    variant="secondary"
                    disabled={busyAttendance}
                    onPress={() => void markAttendance("check-out", record.userId)}
                  />
                ) : null}
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle
          title="Tasks"
          subtitle={`${visibleTasks.length} shown`}
          icon={ListTodo}
          tone="violet"
          action={
            <ChipRow>
              {TASK_FILTERS.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  active={taskFilter === option.value}
                  onPress={() => setTaskFilter(option.value)}
                />
              ))}
            </ChipRow>
          }
        />
        {visibleTasks.length === 0 ? (
          <Card>
            <EmptyState title="No tasks" description="Tasks assigned by an admin appear here." />
          </Card>
        ) : (
          <Card style={styles.listCard}>
            {visibleTasks.map((task, index) => {
              const done = task.status === "done";
              const editable = canToggleTask(task);
              const tone = toneForStatus(task.status);
              return (
                <View
                  key={task.id}
                  style={[styles.taskRow, index > 0 && styles.rowBorder]}
                >
                  <CheckBox
                    checked={done}
                    onToggle={() => void toggleTask(task)}
                    label={task.title}
                  />
                  {task.detail ? <Text style={styles.taskDetail}>{task.detail}</Text> : null}
                  <View style={styles.taskMetaRow}>
                    <Badge label={labelize(task.status)} tone={tone} />
                    {task.dueAt ? (
                      <Text style={styles.meta}>Due {formatTime(task.dueAt)}</Text>
                    ) : null}
                    {!editable ? <Text style={styles.meta}>Assigned to another user</Text> : null}
                  </View>
                </View>
              );
            })}
          </Card>
        )}
      </View>

      <Dialog
        visible={dateOpen}
        title="Pick attendance date"
        description="Enter a date in YYYY-MM-DD format."
        onClose={() => setDateOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setDateOpen(false)} />
            <Button
              label="Open date"
              onPress={() => {
                const value = dateDraft.trim();
                if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
                  showToast("Date must use YYYY-MM-DD.", "error");
                  return;
                }
                setDateKey(value);
                setDateOpen(false);
              }}
            />
          </>
        }
      >
        <Field label="Date" value={dateDraft} onChangeText={setDateDraft} placeholder="YYYY-MM-DD" />
      </Dialog>

      <Dialog
        visible={rangeOpen}
        title="Export attendance range"
        description="Exports attendance records between two dates."
        onClose={() => setRangeOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setRangeOpen(false)} disabled={exportingRange} />
            <Button
              label="Export range CSV"
              loading={exportingRange}
              disabled={exportingRange}
              onPress={async () => {
                const from = rangeFrom.trim();
                const to = rangeTo.trim();
                if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
                  showToast("Use YYYY-MM-DD for both dates.", "error");
                  return;
                }
                if (from > to) {
                  showToast("From date cannot be after To date.", "error");
                  return;
                }
                setExportingRange(true);
                try {
                  const data = await apiRequest<{ filename: string; csv: string }>(
                    `/users/attendance/export?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
                  );
                  await shareCsvText(data.filename || `attendance-${from}-to-${to}.csv`, data.csv || "");
                  setRangeOpen(false);
                } catch (err) {
                  showToast(getErrorMessage(err, "Could not export attendance."), "error");
                } finally {
                  setExportingRange(false);
                }
              }}
            />
          </>
        }
      >
        <Field label="From date" value={rangeFrom} onChangeText={setRangeFrom} placeholder="YYYY-MM-DD" />
        <Field label="To date" value={rangeTo} onChangeText={setRangeTo} placeholder="YYYY-MM-DD" />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { gap: spacing.md },
  section: { gap: spacing.md },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  dateLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    fontFamily: typography.mono,
  },
  rangeRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  attendanceHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  statusLine: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  attendanceActions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  listCard: { padding: 0, overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  rowTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  taskRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 4 },
  taskDetail: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.body,
    marginLeft: 26,
  },
  taskMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginLeft: 26,
    marginTop: 2,
    flexWrap: "wrap",
  },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecdd3",
    borderRadius: 12,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
