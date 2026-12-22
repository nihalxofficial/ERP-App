import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ArrowLeft, KeyRound, Mail, Send } from "lucide-react-native";
import { AUTH_URL } from "@/lib/config";
import { authClient } from "@/lib/auth";
import { getErrorMessage } from "@/lib/format";
import { AuthShell } from "@/components/AuthShell";
import { Button, Field } from "@/components/ui";
import { colors, spacing, typography } from "@/constants/theme";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (!email.trim()) {
      setError("Email is required.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = (await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: `${AUTH_URL}/auth/reset-password`,
      })) as unknown as { error?: { message?: string } | null };
      if (result?.error) {
        throw new Error(result.error.message || "Reset email could not be sent.");
      }
      setSent(true);
    } catch (err) {
      setError(getErrorMessage(err, "Reset email could not be sent."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      icon={KeyRound}
      title="Forgot password?"
      subtitle="Enter your email and we will send a secure reset link."
      footer={
        <Pressable onPress={() => router.replace("/login")}>
          <Text style={styles.footerText}>
            Remembered it? <Text style={styles.link}>Sign in</Text>
          </Text>
        </Pressable>
      }
    >
      <Pressable onPress={() => router.back()} style={styles.backRow}>
        <ArrowLeft size={13} color={colors.textSecondary} strokeWidth={1.5} />
        <Text style={styles.backText}>Back to sign in</Text>
      </Pressable>

      {sent ? (
        <>
          <View style={styles.successBox}>
            <Text style={styles.successText}>
              If this email exists in our system, a password reset link is on its way.
              Check the inbox and spam folder. The link expires in 60 minutes.
            </Text>
          </View>
          <Button label="Back to sign in" onPress={() => router.replace("/login")} fullWidth />
        </>
      ) : (
        <>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            icon={Mail}
          />
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
          <Button
            label="Send reset link"
            icon={Send}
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
