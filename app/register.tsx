import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ArrowLeft, LockKeyhole, Mail, UserRound } from "lucide-react-native";
import { authClient } from "@/lib/auth";
import { getErrorMessage } from "@/lib/format";
import { AuthShell } from "@/components/AuthShell";
import { Button, Field } from "@/components/ui";
import { colors, gradients, spacing, typography } from "@/constants/theme";

function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Z]/.test(password)) return "Password must include an uppercase letter.";
  if (!/[a-z]/.test(password)) return "Password must include a lowercase letter.";
  if (!/[^A-Za-z0-9]/.test(password)) return "Password must include a special character.";
  return null;
}

export default function RegisterScreen() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

  const setField = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    setError(null);
    if (!form.name.trim()) return setError("Name is required.");
    if (!form.email.trim()) return setError("Email is required.");
    const passwordError = passwordProblem(form.password);
    if (passwordError) return setError(passwordError);
    if (form.password !== form.confirm) return setError("Passwords do not match.");

    setLoading(true);
    try {
      const result = (await authClient.signUp.email({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      })) as unknown as { error?: { message?: string } | null };
      if (result?.error) throw new Error(result.error.message || "Registration failed.");
      setRegistered(true);
    } catch (err) {
      setError(getErrorMessage(err, "Registration failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      icon={UserRound}
      title="Create account"
      subtitle="New accounts start with the User role."
      badge="New account"
      accent={["#10b981", "#0ea5e9"]}
      footer={
        <Pressable onPress={() => router.replace("/login")}>
          <Text style={styles.footerText}>
            Already have an account? <Text style={styles.link}>Sign in</Text>
          </Text>
        </Pressable>
      }
    >
      <Pressable onPress={() => router.replace("/login")} style={styles.backRow}>
        <ArrowLeft size={13} color={colors.textSecondary} strokeWidth={1.5} />
        <Text style={styles.backText}>Back to sign in</Text>
      </Pressable>

      {registered ? (
        <>
          <View style={styles.successBox}>
            <Text style={styles.successText}>
              Account created. An admin must change your role to Employee before you can open the dashboard.
            </Text>
          </View>
          <Button label="Go to sign in" onPress={() => router.replace("/login")} fullWidth />
        </>
      ) : (
        <>
          <Field label="Name" value={form.name} onChangeText={(v) => setField("name", v)} placeholder="Your name" icon={UserRound} />
          <Field
            label="Email"
            value={form.email}
            onChangeText={(v) => setField("email", v)}
            placeholder="you@example.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            icon={Mail}
          />
          <Field
            label="Password"
            value={form.password}
            onChangeText={(v) => setField("password", v)}
            placeholder="Password"
            secureTextEntry
            autoCapitalize="none"
            icon={LockKeyhole}
            helper="At least 8 characters with uppercase, lowercase and a special character."
          />
          <Field
            label="Confirm password"
            value={form.confirm}
            onChangeText={(v) => setField("confirm", v)}
            placeholder="Repeat password"
            secureTextEntry
            autoCapitalize="none"
            icon={LockKeyhole}
          />
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
          <Button
            label="Create account"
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
