import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Sparkles,
} from "lucide-react-native";
import {
  colors,
  gradients,
  radii,
  shadows,
  spacing,
  typography,
} from "@/constants/theme";
import { AUTH_URL } from "@/lib/config";
import { useAuth } from "@/lib/app-context";
import { getErrorMessage } from "@/lib/format";
import { Button, Card, Field } from "@/components/ui";

export default function LoginScreen() {
  const { signIn, notice } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(getErrorMessage(err, "Sign in failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LinearGradient colors={gradients.auth} style={styles.safe}>
      <View pointerEvents="none" style={styles.orbTopLeft} />
      <View pointerEvents="none" style={styles.orbTopRight} />
      <View pointerEvents="none" style={styles.orbBottom} />
      <SafeAreaView style={styles.safeTransparent}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.container}>
              <Pressable
                onPress={() => void Linking.openURL(AUTH_URL).catch(() => undefined)}
                style={({ pressed }) => [
                  styles.backPill,
                  pressed && { backgroundColor: colors.surface },
                ]}
              >
                <ArrowLeft size={12} color={colors.textSecondary} strokeWidth={1.5} />
                <Text style={styles.backPillText}>Back to home</Text>
              </Pressable>

              <Card variant="soft" style={styles.panel}>
                <LinearGradient
                  colors={gradients.accentBar}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.accentBar}
                />

                <View style={styles.brandBlock}>
                  <LinearGradient
                    colors={gradients.brandTile}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.lockTile}
                  >
                    <LockKeyhole size={22} color="#ffffff" strokeWidth={1.5} />
                  </LinearGradient>

                  <View style={styles.secureBadge}>
                    <Sparkles size={10} color={colors.primary} strokeWidth={1.5} />
                    <Text style={styles.secureBadgeText}>Secure workspace</Text>
                  </View>

                  <Text style={styles.heading}>Welcome back</Text>
                  <Text style={styles.subheading}>Sign in to your workspace.</Text>
                </View>

                <View style={styles.formInset}>
                  {notice ? (
                    <View style={styles.noticeBox}>
                      <LockKeyhole size={14} color={colors.warning} strokeWidth={1.5} />
                      <Text style={styles.noticeText}>{notice}</Text>
                    </View>
                  ) : null}

                  <Field
                    label="Email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@example.com"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    icon={Mail}
                  />
                  <Field
                    key={showPassword ? "password-visible" : "password-hidden"}
                    label="Password"
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType="password"
                    returnKeyType="done"
                    onSubmitEditing={() => void handleSubmit()}
                    icon={LockKeyhole}
                    rightAccessory={
                      <Pressable
                        onPress={() => setShowPassword((value) => !value)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                        style={styles.eyeButton}
                      >
                        {showPassword ? (
                          <EyeOff size={17} color={colors.textSecondary} strokeWidth={1.5} />
                        ) : (
                          <Eye size={17} color={colors.textSecondary} strokeWidth={1.5} />
                        )}
                      </Pressable>
                    }
                  />

                  <View style={styles.forgotRow}>
                    <Pressable
                      onPress={() =>
                        void Linking.openURL(
                          `${AUTH_URL}/auth/forgot-password`,
                        ).catch(() => undefined)
                      }
                    >
                      <Text style={styles.linkText}>Forgot password?</Text>
                    </Pressable>
                  </View>

                  {error ? (
                    <View style={styles.errorBox}>
                      <Text style={styles.errorText}>{error}</Text>
                    </View>
                  ) : null}

                  <Button
                    label="Sign in"
                    onPress={() => void handleSubmit()}
                    loading={submitting}
                    disabled={submitting}
                    size="lg"
                    fullWidth
                    style={styles.signInButton}
                  />
                </View>

                <Pressable
                  onPress={() =>
                    void Linking.openURL(`${AUTH_URL}/auth/register`).catch(() => undefined)
                  }
                  style={styles.registerRow}
                >
                  <Text style={styles.footerText}>
                    New here?{" "}
                    <Text style={styles.linkText}>Create an account</Text>
                  </Text>
                </Pressable>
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
  safeTransparent: { flex: 1 },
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
  orbBottom: {
    position: "absolute",
    bottom: -140,
    right: -60,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: "rgba(244, 114, 182, 0.1)",
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: spacing.lg,
  },
  container: {
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
    gap: spacing.sm,
  },
  backPill: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.85)",
    backgroundColor: "rgba(255,255,255,0.72)",
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  backPillText: {
    color: colors.textSecondary,
    fontSize: 10,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  panel: {
    padding: spacing.xl,
    paddingTop: spacing.xxl + 4,
    borderRadius: radii.xxl,
    overflow: "hidden",
    gap: spacing.lg,
  },
  accentBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 6,
  },
  brandBlock: { alignItems: "center", gap: spacing.sm },
  lockTile: {
    width: 48,
    height: 48,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    ...shadows.primary,
  },
  secureBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: "#e0e7ff",
    backgroundColor: "rgba(238, 242, 255, 0.82)",
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 2,
  },
  secureBadgeText: {
    color: colors.primary,
    fontSize: 8,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.3,
    fontFamily: typography.bold,
  },
  heading: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "700",
    letterSpacing: -0.4,
    fontFamily: typography.bold,
    marginTop: 2,
  },
  subheading: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: typography.body,
  },
  formInset: {
    backgroundColor: "rgba(248, 250, 252, 0.7)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.85)",
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  eyeButton: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  forgotRow: { alignItems: "flex-end", marginTop: -4 },
  linkText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  errorBox: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: "rgba(254, 205, 211, 0.9)",
    backgroundColor: "rgba(255, 241, 242, 0.85)",
    padding: spacing.md,
  },
  errorText: {
    color: "#be123c",
    fontSize: 11,
    lineHeight: 17,
    fontFamily: typography.body,
  },
  noticeBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: "#fde68a",
    backgroundColor: "rgba(255, 251, 235, 0.9)",
    padding: spacing.md,
  },
  noticeText: {
    flex: 1,
    color: colors.warning,
    fontSize: 11,
    lineHeight: 17,
    fontFamily: typography.body,
  },
  signInButton: { borderRadius: radii.md, marginTop: 2 },
  registerRow: { alignItems: "center", paddingTop: 2 },
  footerText: {
    color: colors.textMuted,
    fontSize: 11,
    fontFamily: typography.body,
  },
});
