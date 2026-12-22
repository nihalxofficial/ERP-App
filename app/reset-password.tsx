import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft, LockKeyhole, ShieldCheck } from "lucide-react-native";
import { authClient } from "@/lib/auth";
import { getErrorMessage } from "@/lib/format";
import { AuthShell } from "@/components/AuthShell";
import { Button, Field } from "@/components/ui";
import { colors, spacing, typography } from "@/constants/theme";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string; error?: string }>();
  const token = String(params.token || "");
  const tokenError = params.error ? String(params.error) : "";
  const invalid = !token || tokenError === "INVALID_TOKEN";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async () => {
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const result = (await authClient.resetPassword({
        newPassword: password,
        token,
      })) as unknown as { error?: { message?: string } | null };
      if (result?.error) {
        throw new Error(result.error.message || "Password could not be reset.");
      }
      setDone(true);
    } catch (err) {
      setError(getErrorMessage(err, "Password could not be reset."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      icon={ShieldCheck}
      title="Choose a new password"
      subtitle="Use at least 8 characters. The reset link works once."
      footer={
        <Pressable onPress={() => router.replace("/forgot-password")}>
          <Text style={styles.footerText}>
            Need a new link? <Text style={styles.link}>Start over</Text>
          </Text>
        </Pressable>
      }
    >
      <Pressable onPress={() => router.replace("/login")} style={styles.backRow}>
        <ArrowLeft size={13} color={colors.textSecondary} strokeWidth={1.5} />
        <Text style={styles.backText}>Back to sign in</Text>
      </Pressable>

      {invalid ? (
        <>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              This reset link is invalid or has expired. Request a new link to continue.
            </Text>
          </View>
          <Button
            label="Request a new link"
            onPress={() => router.replace("/forgot-password")}
            fullWidth
          />
        </>
      ) : done ? (
        <>
          <View style={styles.successBox}>
            <Text style={styles.successText}>
              Password updated. You can now sign in with the new password.
            </Text>
          </View>
          <Button label="Sign in now" onPress={() => router.replace("/login")} fullWidth />
        </>
      ) : (
        <>
          <Field
            label="New password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            icon={LockKeyhole}
            placeholder="New password"
          />
          <Field
            label="Confirm new password"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            autoCapitalize="none"
            icon={LockKeyhole}
            placeholder="Repeat new password"
          />
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
          <Button
            label="Update password"
            onPress={() => void submit()}
            loading={loading}
            disabled={loading}
            size="lg"
            fullWidth
          />
        </>
      )}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  backRow: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  backText: { color: colors.textSecondary, fontSize: 11, fontWeight: "600", fontFamily: typography.medium },
  successBox: {
    backgroundColor: colors.successSoft,
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 12,
    padding: spacing.md,
  },
  successText: { color: colors.success, fontSize: 11, lineHeight: 17, fontFamily: typography.body },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: "#fecdd3",
    borderRadius: 12,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 11, lineHeight: 17, fontFamily: typography.body },
  footerText: { color: colors.textMuted, fontSize: 11, fontFamily: typography.body },
  link: { color: colors.primary, fontWeight: "600", fontFamily: typography.medium },
});
