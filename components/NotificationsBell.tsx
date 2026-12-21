import React, { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useRouter } from "expo-router";
import { Bell } from "lucide-react-native";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/app-context";
import { IconButton } from "./ui";

export function NotificationsBell() {
  const router = useRouter();
  const { can } = useAuth();
  const [unread, setUnread] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!can("notifications.view")) {
      setUnread(0);
      return;
    }

    let active = true;
    const poll = async () => {
      if (AppState.currentState !== "active") return;
      try {
        const data = await apiRequest<{ unread: number }>("/notifications/count", {
          storeId: null,
          skipStore: true,
        });
        if (active && mounted.current) setUnread(Number(data?.unread || 0));
      } catch {
        // polling errors are ignored; next tick retries
      }
    };

    void poll();
    const timer = setInterval(poll, 5000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void poll();
    });

    return () => {
      active = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, [can]);

  if (!can("notifications.view")) return null;

  return (
    <IconButton
      icon={Bell}
      accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      badge={unread}
      tone="danger"
      onPress={() => router.push("/notifications")}
    />
  );
}
