import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors, spacing, typography } from "@/constants/theme";
import { AuthProvider, StoreProvider, useAuth, useStore } from "@/lib/app-context";
import { ToastHost } from "@/components/ToastHost";

function RootNavigator() {
  const { ready, user } = useAuth();
  const { loaded, selectedStoreId } = useStore();
  const segments = useSegments();
  const router = useRouter();
  const top = segments[0];

  useEffect(() => {
    if (!ready) return;

    const authRoutes = new Set(["login", "forgot-password", "reset-password", "register"]);

    if (!user) {
      if (!top || !authRoutes.has(top)) router.replace("/login");
      return;
    }

    if (!loaded) return;

    if (!selectedStoreId) {
      if (top !== "store-select") router.replace("/store-select");
      return;
    }

    if (top === "login" || !top) {
      router.replace("/(tabs)");
    }
  }, [ready, user, loaded, selectedStoreId, top, router]);

  if (!ready || (user && !loaded)) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator color={colors.primary} />
        <Text style={styles.bootText}>Loading workspace…</Text>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="login" options={{ animation: "fade" }} />
      <Stack.Screen name="store-select" options={{ animation: "fade" }} />
      <Stack.Screen name="(tabs)" options={{ animation: "fade" }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <StoreProvider>
          <View style={styles.navigatorWrap}>
            <RootNavigator />
            <ToastHost />
          </View>
        </StoreProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  navigatorWrap: { flex: 1 },
  boot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
  bootText: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: typography.body,
  },
});
