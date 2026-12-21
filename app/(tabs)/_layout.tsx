import React from "react";
import { Platform } from "react-native";
import { Tabs } from "expo-router";
import {
  CalendarCheck,
  ClipboardList,
  Home,
  ScanLine,
  Truck,
} from "lucide-react-native";
import { colors, typography } from "@/constants/theme";
import { useAuth } from "@/lib/app-context";

export default function TabsLayout() {
  const { can } = useAuth();
  const canCourier =
    can("courier.view") ||
    can("courier.book") ||
    can("courier.resend") ||
    can("courier.scan") ||
    can("courier.pickup");

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: Platform.OS === "ios" ? 84 : 64,
          paddingTop: 6,
          paddingBottom: Platform.OS === "ios" ? 24 : 8,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "500",
          fontFamily: typography.medium,
        },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Dashboard",
          tabBarIcon: ({ color }) => <Home size={20} color={color} strokeWidth={1.5} />,
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: "Orders",
          href: can("orders.view") ? undefined : null,
          tabBarIcon: ({ color }) => (
            <ClipboardList size={20} color={color} strokeWidth={1.5} />
          ),
        }}
      />
      <Tabs.Screen
        name="courier"
        options={{
          title: "Courier",
          href: canCourier ? undefined : null,
          tabBarIcon: ({ color }) => <Truck size={20} color={color} strokeWidth={1.5} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: "Scan",
          href: can("courier.scan") ? undefined : null,
          tabBarIcon: ({ color }) => <ScanLine size={20} color={color} strokeWidth={1.5} />,
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: "Attendance",
          tabBarIcon: ({ color }) => (
            <CalendarCheck size={20} color={color} strokeWidth={1.5} />
          ),
        }}
      />
    </Tabs>
  );
}
