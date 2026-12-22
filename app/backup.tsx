import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { File, Paths } from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import * as Sharing from "expo-sharing";
import { DatabaseBackup, Download, Play, RotateCcw, Trash2, Upload } from "lucide-react-native";
import { colors, labelize, spacing, toneForStatus, typography } from "@/constants/theme";
import { authClient } from "@/lib/auth";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { showToast } from "@/lib/toast";
import { formatDateTime, getErrorMessage } from "@/lib/format";
import type { BackupDownloadResponse, BackupListResponse, BackupSummary } from "@/lib/types";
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
  SectionTitle,
} from "@/components/ui";

type ConfirmState =
  | { kind: "restore-existing"; backup: BackupSummary }
  | { kind: "restore-file"; content: string; fileName: string }
  | { kind: "delete"; backup: BackupSummary }
  | null;

export default function BackupScreen() {
  const router = useRouter();
  const { user, can } = useAuth();
  const allowed = user?.role === "admin" && can("backup.manage");

  const [data, setData] = useState<BackupListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [downloadTarget, setDownloadTarget] = useState<BackupSummary | null>(null);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    frequency: "daily",
    time: "00:00",
    retention: "14",
  });

  const load = useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (!allowed) {
        setLoading(false);
        return;
      }
      if (mode === "refresh") setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await apiRequest<BackupListResponse>("/backups");
        setData(result);
      } catch (err) {
        setError(getErrorMessage(err, "Could not load backups."));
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

  const runBackup = async () => {
    setRunning(true);
    setError(null);
    setMessage(null);
    try {
      const created = await apiRequest<BackupSummary>("/backups", {
        method: "POST",
        body: {},
        timeoutMs: 120000,
      });
      setMessage(
        `Backup created (${created.recordCount} records, ${Math.max(1, Math.round(created.size / 1024))} KB).`,
      );
      await load("refresh");
    } catch (err) {
      setError(getErrorMessage(err, "Could not create backup."));
    } finally {
      setRunning(false);
    }
  };

  const openSchedule = () => {
    const current = data?.schedule;
    setScheduleForm({
      frequency: current?.frequency || "daily",
      time: current?.time || "00:00",
      retention: String(current?.retention || 14),
    });
    setScheduleOpen(true);
  };

  const saveSchedule = async () => {
    const retention = Number(scheduleForm.retention);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(scheduleForm.time.trim())) {
      showToast("Time must use HH:mm (24-hour) format.", "error");
      return;
    }
    if (!Number.isInteger(retention) || retention < 1 || retention > 90) {
      showToast("Retention must be between 1 and 90.", "error");
      return;
    }
    setScheduleSaving(true);
    try {
      await apiRequest("/backups/schedule", {
        method: "PATCH",
        body: {
          frequency: scheduleForm.frequency,
          retention,
          time: scheduleForm.time.trim(),
        },
      });
      showToast("Backup schedule saved.", "success");
      setScheduleOpen(false);
      await load("refresh");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not save schedule."), "error");
    } finally {
      setScheduleSaving(false);
    }
  };

  const beginDownload = (backup: BackupSummary) => {
    setDownloadTarget(backup);
    setPassword("");
    setPasswordError(null);
  };

  const confirmDownload = async () => {
    if (!downloadTarget || !user?.email) return;
    if (!password) {
      setPasswordError("Enter your account password.");
      return;
    }
    setDownloading(true);
    setPasswordError(null);
    try {
      const signIn = (await authClient.signIn.email({
        email: user.email,
        password,
      })) as unknown as { error?: { message?: string } | null };
      if (signIn?.error) {
        setPasswordError("Incorrect password. Please try again.");
        return;
      }

      const payload = await apiRequest<BackupDownloadResponse>(
        `/backups/${downloadTarget.id}/download`,
        { timeoutMs: 120000 },
      );

      const target = new File(Paths.cache, payload.fileName || downloadTarget.fileName);
      if (target.exists) target.delete();
      target.create({ overwrite: true });
      target.write(payload.content);

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(target.uri, {
          mimeType: "application/octet-stream",
          dialogTitle: "Save encrypted backup",
        });
      }
      setMessage(`Encrypted backup ready: ${payload.fileName || downloadTarget.fileName}`);
      setDownloadTarget(null);
      setPassword("");
    } catch (err) {
      const text = getErrorMessage(err, "Could not download backup.");
      if (text.toLowerCase().includes("invalid") || text.toLowerCase().includes("password")) {
        setPasswordError("Incorrect password. Please try again.");
      } else {
        setPasswordError(text);
      }
    } finally {
      setDownloading(false);
    }
  };

  const pickRestoreFile = async () => {
    setError(null);
    setMessage(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/json", "text/plain", "*/*"],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      let content = "";
      try {
        const file = new File(asset.uri);
        content = await file.text();
      } catch {
        const response = await fetch(asset.uri);
        content = await response.text();
      }
      if (!content.trim()) {
        setError("Backup file is empty.");
        return;
      }
      setConfirm({ kind: "restore-file", content, fileName: asset.name || "backup.json" });
    } catch (err) {
      setError(getErrorMessage(err, "Could not read backup file."));
    }
  };

  const runConfirm = async () => {
    if (!confirm) return;
    setConfirmBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (confirm.kind === "delete") {
        await apiRequest(`/backups/${confirm.backup.id}`, { method: "DELETE" });
        setMessage("Backup deleted.");
      } else if (confirm.kind === "restore-existing") {
        const result = await apiRequest<{ restoredRecords: number }>(
          `/backups/${confirm.backup.id}/restore`,
          { method: "POST", body: {}, timeoutMs: 300000 },
        );
        setMessage(`Database restored (${result.restoredRecords} records).`);
      } else {
        const result = await apiRequest<{ restoredRecords: number }>(
          "/backups/restore-file",
          { method: "POST", body: { content: confirm.content }, timeoutMs: 300000 },
        );
        setMessage(`Database restored from file (${result.restoredRecords} records).`);
      }
      setConfirm(null);
      await load("refresh");
    } catch (err) {
      setError(getErrorMessage(err, "Action failed."));
    } finally {
      setConfirmBusy(false);
    }
  };

  if (!allowed) {
    return (
      <Screen>
        <BackHeader title="Backup" onBack={() => router.back()} />
        <Card>
          <EmptyState
            title="Admin only"
            description="Backup and restore are available only to administrators with backup permission."
          />
        </Card>
      </Screen>
    );
  }

  const backupList = data?.backups || [];
  const schedule = data?.schedule;

  return (
    <Screen refreshing={refreshing} onRefresh={() => void load("refresh")}>
      <BackHeader title="Backup" subtitle="Encrypted database snapshots" onBack={() => router.back()} />

      {message ? (
        <View style={styles.successBox}>
          <Text style={styles.successText}>{message}</Text>
        </View>
      ) : null}
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Card style={styles.card}>
        <SectionTitle
          title="Snapshots"
          subtitle={
            schedule
              ? `Schedule: ${labelize(schedule.frequency)}${schedule.frequency !== "off" ? ` at ${schedule.time} (${schedule.timeZone})` : ""} · keep ${schedule.retention}`
              : "Manual and scheduled encrypted backups"
          }
          icon={DatabaseBackup}
          tone="primary"
          action={
            <Button
              label="Schedule"
              size="sm"
              variant="secondary"
              onPress={openSchedule}
            />
          }
        />
        <View style={styles.actions}>
          <Button
            label="Run backup now"
            icon={Play}
            onPress={() => void runBackup()}
            loading={running}
            disabled={running}
          />
          <Button
            label="Restore from file"
            variant="secondary"
            icon={Upload}
            onPress={() => void pickRestoreFile()}
            loading={uploading}
            disabled={uploading}
          />
        </View>
        {schedule?.lastScheduledAt ? (
          <Text style={styles.meta}>
            Last scheduled run: {formatDateTime(schedule.lastScheduledAt)}
          </Text>
        ) : null}
      </Card>

      {loading && !data ? <LoadingState label="Loading backups…" /> : null}
      {error && !data ? <ErrorState message={error} onRetry={() => void load("initial")} /> : null}
      {data && backupList.length === 0 ? (
        <Card>
          <EmptyState title="No backups yet" description="Run a backup to create the first encrypted snapshot." />
        </Card>
      ) : null}

      {backupList.map((backup) => {
        const busy = busyId === backup.id;
        const tone = toneForStatus(backup.status);
        return (
          <Card key={backup.id} style={styles.backupCard}>
            <View style={styles.backupTop}>
              <View style={styles.flex}>
                <Text style={styles.fileName} numberOfLines={1}>
                  {backup.fileName}
                </Text>
                <Text style={styles.meta}>
                  {labelize(backup.trigger)} · {formatDateTime(backup.createdAt)}
                </Text>
              </View>
              <Badge label={labelize(backup.status)} tone={tone} />
            </View>
            <Text style={styles.meta}>
              {backup.recordCount} records · {Math.max(1, Math.round(backup.size / 1024))} KB
            </Text>
            {backup.error ? <Text style={styles.errorText}>{backup.error}</Text> : null}
            <View style={styles.actions}>
              {backup.hasPayload ? (
                <>
                  <Button
                    label="Download"
                    size="sm"
                    variant="secondary"
                    icon={Download}
                    onPress={() => beginDownload(backup)}
                    disabled={busy}
                  />
                  <Button
                    label="Restore"
                    size="sm"
                    variant="soft"
                    icon={RotateCcw}
                    onPress={() => setConfirm({ kind: "restore-existing", backup })}
                    loading={busy}
                    disabled={busy}
                  />
                </>
              ) : null}
              <Button
                label="Delete"
                size="sm"
                variant="ghost"
                icon={Trash2}
                onPress={() => setConfirm({ kind: "delete", backup })}
                disabled={busy}
              />
            </View>
          </Card>
        );
      })}

      <Dialog
        visible={scheduleOpen}
        title="Backup schedule"
        description="Automatic backups run at a fixed local time in the store timezone (Asia/Dhaka by default)."
        onClose={() => setScheduleOpen(false)}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setScheduleOpen(false)} disabled={scheduleSaving} />
            <Button label="Save schedule" onPress={() => void saveSchedule()} loading={scheduleSaving} disabled={scheduleSaving} />
          </>
        }
      >
        <Text style={styles.meta}>Frequency</Text>
        <ChipRow>
          <Chip label="Off" active={scheduleForm.frequency === "off"} onPress={() => setScheduleForm((c) => ({ ...c, frequency: "off" }))} />
          <Chip label="Daily" active={scheduleForm.frequency === "daily"} onPress={() => setScheduleForm((c) => ({ ...c, frequency: "daily" }))} />
          <Chip label="Weekly" active={scheduleForm.frequency === "weekly"} onPress={() => setScheduleForm((c) => ({ ...c, frequency: "weekly" }))} />
        </ChipRow>
        <Field
          label="Backup time (HH:mm, 24-hour)"
          value={scheduleForm.time}
          onChangeText={(value) => setScheduleForm((c) => ({ ...c, time: value }))}
          placeholder="00:00"
        />
        <Field
          label="Retention (1–90 snapshots)"
          value={scheduleForm.retention}
          onChangeText={(value) => setScheduleForm((c) => ({ ...c, retention: value }))}
          keyboardType="number-pad"
          placeholder="14"
        />
      </Dialog>

      <Dialog
        visible={Boolean(downloadTarget)}
        title="Download encrypted backup"
        description={
          downloadTarget
            ? `Enter your account password to download ${downloadTarget.fileName}. The file stays encrypted at rest.`
            : undefined
        }
        onClose={() => {
          if (!downloading) setDownloadTarget(null);
        }}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setDownloadTarget(null)} disabled={downloading} />
            <Button label="Download" onPress={() => void confirmDownload()} loading={downloading} disabled={downloading} />
          </>
        }
      >
        <Field
          label="Account password"
          value={password}
          onChangeText={setPassword}
          placeholder="Your login password"
          secureTextEntry
          error={passwordError}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </Dialog>

      <Dialog
        visible={Boolean(confirm)}
        title={
          confirm?.kind === "delete"
            ? "Delete backup snapshot?"
            : confirm?.kind === "restore-existing"
              ? `Restore "${confirm.backup.fileName}"?`
              : `Restore from "${confirm?.kind === "restore-file" ? confirm.fileName : ""}"?`
        }
        description={
          confirm?.kind === "delete"
            ? "This permanently deletes the selected backup snapshot."
            : "Restoring replaces current ERP tables and clears sessions. A safety snapshot is created first."
        }
        onClose={() => {
          if (!confirmBusy) setConfirm(null);
        }}
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setConfirm(null)} disabled={confirmBusy} />
            <Button
              label={confirm?.kind === "delete" ? "Delete backup" : "Restore data"}
              variant={confirm?.kind === "delete" ? "danger" : "primary"}
              onPress={() => void runConfirm()}
              loading={confirmBusy}
              disabled={confirmBusy}
            />
          </>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  card: { gap: spacing.md },
  backupCard: { gap: spacing.sm },
  backupTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  fileName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    fontFamily: typography.mono,
  },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  successBox: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 12,
    padding: spacing.md,
  },
  successText: { color: colors.success, fontSize: 12, fontFamily: typography.body },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecdd3",
    borderRadius: 12,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
