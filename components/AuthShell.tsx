import React from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Card } from "@/components/ui";
import { colors, gradients, radii, shadows, spacing, typography } from "@/constants/theme";

export type AuthIcon = React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export function AuthShell({
  icon: Icon,
  title,
  subtitle,
  badge,
  accent = gradients.brandTile,
  children,
  footer,
}: {
  icon: AuthIcon;
  title: string;
  subtitle: string;
  badge?: string;
  accent?: readonly [string, string];
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <LinearGradient colors={gradients.auth} style={styles.safe}>
      <View pointerEvents="none" style={styles.orbTopLeft} />
      <View pointerEvents="none" style={styles.orbTopRight} />
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={styles.container}>
              <Card variant="soft" style={styles.panel}>
                <LinearGradient colors={gradients.accentBar} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.accentBar} />
                <View style={styles.brandBlock}>
                  <LinearGradient colors={accent} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.tile}>
                    <Icon size={22} color="#ffffff" strokeWidth={1.5} />
                  </LinearGradient>
                  {badge ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>{badge}</Text>
                    </View>
                  ) : null}
                  <Text style={styles.heading}>{title}</Text>
                  <Text style={styles.subheading}>{subtitle}</Text>
                </View>
                <View style={styles.inset}>{children}</View>
                {footer ? <View style={styles.footer}>{footer}</View> : null}
              </Card>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  orbTopLeft: {
    position: "absolute",
    top: -120,
    left: -110,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: "rgba(129, 140, 248, 0.18)",
  },
  orbTopRight: {
    position: "absolute",
    top: -90,
    right: -100,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(56, 189, 248, 0.13)",
  },
  scroll: { flexGrow: 1, justifyContent: "center", padding: spacing.lg },
  container: { width: "100%", maxWidth: 460, alignSelf: "center" },
  panel: {
    padding: spacing.xl,
    paddingTop: spacing.xxl,
    borderRadius: radii.xxl,
    overflow: "hidden",
    gap: spacing.lg,
  },
  accentBar: { position: "absolute", top: 0, left: 0, right: 0, height: 6 },
  brandBlock: { alignItems: "center", gap: spacing.sm },
  tile: {
    width: 48,
    height: 48,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.primary,
  },
  badge: {
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: "#e0e7ff",
    backgroundColor: "rgba(238, 242, 255, 0.82)",
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: {
    color: colors.primary,
    fontSize: 8,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.2,
    fontFamily: typography.bold,
  },
  heading: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.4,
    fontFamily: typography.bold,
    marginTop: 2,
    textAlign: "center",
  },
  subheading: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 17,
    fontFamily: typography.body,
    textAlign: "center",
  },
  inset: {
    backgroundColor: "rgba(248, 250, 252, 0.7)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.85)",
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  footer: { alignItems: "center", paddingTop: 2 },
});
