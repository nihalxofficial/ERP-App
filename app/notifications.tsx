import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { BellDot, CheckCheck } from "lucide-react-native";
import { colors, spacing, typography } from "@/constants/theme";
import { apiRequest } from "@/lib/api";
import { useAuth, useStore } from "@/lib/app-context";
import { relativeTime } from "@/lib/format";
import { notificationRoute } from "@/lib/navigation";
import type { NotificationListResponse, NotificationRow } from "@/lib/types";
import {
  BackHeader,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from "@/components/ui";

export default function NotificationsScreen() {
  const router = useRouter();
  const { can } = useAuth();
  const { stores, selectedStoreId, selectStore } = useStore();
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const activeRef = useRef(true);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
    };
  }, []);

  const loadFirstPage = useCallback(
    async (mode: "initial" | "refresh" | "poll" = "initial") => {
      if (!can("notifications.view")) return;
      if (mode === "refresh") setRefreshing(true);
      else if (mode === "initial") setLoading(true);
      if (mode !== "poll") setError(null);
      try {
        const [list, count] = await Promise.all([
          apiRequest<NotificationListResponse>("/notifications?page=1"),
          apiRequest<{ unread: number }>("/notifications/count", { skipStore: true }),
        ]);
        if (!activeRef.current) return;
        setRows(list.rows || []);
        setPage(1);
        setTotalPages(Math.max(1, list.totalPages || 1));
        setUnread(Number(count?.unread || 0));
        setError(null);
      } catch (err) {
        if (mode !== "poll" && activeRef.current) {
          setError(err instanceof Error ? err.message : "Could not load notifications.");
        }
      } finally {
        if (activeRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [can],
  );

  useEffect(() => {
    void loadFirstPage("initial");
  }, [loadFirstPage]);

  useEffect(() => {
    if (!can("notifications.view")) return;
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void loadFirstPage("poll");
    }, 5000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void loadFirstPage("poll");
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [can, loadFirstPage]);

  const loadMore = async () => {
    if (loadingMore || page >= totalPages) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const list = await apiRequest<NotificationListResponse>(
        `/notifications?page=${nextPage}`,
      );
      setRows((current) => {
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...(list.rows || []).filter((item) => !seen.has(item.id))];
      });
      setPage(nextPage);
      setTotalPages(Math.max(1, list.totalPages || 1));
    } catch {
      // keep existing rows
    } finally {
      setLoadingMore(false);
    }
  };

  const markReadLocal = (id: number) => {
    setRows((current) =>
      current.map((item) => (item.id === id ? { ...item, isRead: true } : item)),
    );
  };

  const handleOpen = async (item: NotificationRow) => {
    setBusyId(item.id);
    try {
      if (!item.isRead) {
        markReadLocal(item.id);
        setUnread((value) => Math.max(0, value - 1));
        apiRequest(`/notifications/${item.id}/read`, { method: "PATCH" }).catch(() => undefined);
      }
      if (item.storeId && item.storeId !== selectedStoreId) {
        const store = stores.find((option) => option.id === item.storeId);
        if (store) await selectStore(store.id);
      }
      const route = notificationRoute(item.link);
      if (route) router.push(route as never);
    } finally {
      setBusyId(null);
    }
  };

  const markAll = async () => {
    setRows((current) => current.map((item) => ({ ...item, isRead: true })));
    setUnread(0);
    try {
      await apiRequest("/notifications/read-all", { method: "POST" });
    } catch {
      await loadFirstPage("refresh");
    }
  };

  if (!can("notifications.view")) {
    return (
      <Screen>
        <BackHeader title="Notifications" onBack={() => router.back()} />
        <Card>
          <EmptyState
            title="Notifications not available"
            description="Your account does not have permission to view notifications."
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={() => void loadFirstPage("refresh")}>
      <BackHeader
        title="Notifications"
        subtitle={`Last 7 days · ${unread} unread`}
        onBack={() => router.back()}
        right={
          <Button
            label="Mark all read"
            size="sm"
            variant="ghost"
            icon={CheckCheck}
            onPress={() => void markAll()}
            disabled={unread === 0}
          />
        }
      />

      {loading && rows.length === 0 ? <LoadingState label="Loading notifications…" /> : null}
      {error && rows.length === 0 ? (
        <ErrorState message={error} onRetry={() => void loadFirstPage("initial")} />
      ) : null}
      {!loading && rows.length === 0 && !error ? (
        <Card>
          <EmptyState title="No activity in the last 7 days" />
        </Card>
      ) : null}

      {rows.length > 0 ? (
        <Card style={styles.listCard}>
          {rows.map((item, index) => {
            const unreadItem = !item.isRead;
            return (
              <Pressable
                key={item.id}
                onPress={() => void handleOpen(item)}
                disabled={busyId === item.id}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.row,
                  index > 0 && styles.rowBorder,
                  unreadItem && styles.unreadRow,
                  pressed && { backgroundColor: colors.surfacePressed },
                ]}
              >
                <View style={styles.dotColumn}>
                  {unreadItem ? <BellDot size={16} color={colors.primary} strokeWidth={1.5} /> : <View style={styles.readDot} />}
                </View>
                <View style={styles.flex}>
                  <View style={styles.titleRow}>
                    <Text style={[styles.title, unreadItem && styles.unreadTitle]} numberOfLines={2}>
                      {item.title}
                    </Text>
                    <Text style={styles.time}>{relativeTime(item.createdAt)}</Text>
                  </View>
                  {item.message ? (
                    <Text style={styles.message} numberOfLines={3}>
                      {item.message}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </Card>
      ) : null}

      {page < totalPages ? (
        <Button
          label={loadingMore ? "Loading…" : "Load older notifications"}
          variant="secondary"
          onPress={() => void loadMore()}
          loading={loadingMore}
          disabled={loadingMore}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  listCard: { padding: 0, overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.borderSoft },
  unreadRow: { backgroundColor: "#fbfcff" },
  dotColumn: { width: 22, alignItems: "center", paddingTop: 1 },
  readDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
    marginTop: 5,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: typography.body,
  },
  unreadTitle: { color: colors.text, fontWeight: "600", fontFamily: typography.medium },
  time: {
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: typography.mono,
    marginTop: 2,
  },
  message: {
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
    fontFamily: typography.body,
  },
});
