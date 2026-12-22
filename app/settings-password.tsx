import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { KeyRound } from "lucide-react-native";
import { colors, spacing, typography } from "@/constants/theme";
import { authClient } from "@/lib/auth";
import { showToast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/format";
import { BackHeader, Button, Card, Field, Screen, SectionTitle } from "@/components/ui";

export default function PasswordScreen() {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validate = () => {
    if (!currentPassword || !newPassword || !confirmPassword) return "Fill all password fields.";
    if (newPassword.length < 8) return "New password must be at least 8 characters.";
    if (!/[A-Z]/.test(newPassword)) return "New password must contain an uppercase letter.";
    if (!/[a-z]/.test(newPassword)) return "New password must contain a lowercase letter.";
    if (!/[^A-Za-z0-9]/.test(newPassword)) return "New password must contain a special character.";
    if (newPassword === currentPassword) return "New password must be different from the current password.";
    if (newPassword !== confirmPassword) return "New password and confirm password do not match.";
    return null;
  };

  const submit = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = (await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      })) as unknown as { error?: { message?: string } | null };
      if (result?.error) {
        setError(result.error.message || "Could not update password.");
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      showToast("Password updated. Other sessions have been signed out.", "success");
    } catch (err) {
      setError(getErrorMessage(err, "Could not update password."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <BackHeader title="Password" subtitle="Change your account password" onBack={() => router.back()} />
      <Card style={styles.card}>
        <SectionTitle title="Change password" icon={KeyRound} tone="primary" />
        <Field label="Current password" value={currentPassword} onChangeText={setCurrentPassword} secureTextEntry autoCapitalize="none" />
        <Field label="New password" value={newPassword} onChangeText={setNewPassword} secureTextEntry autoCapitalize="none" helper="8+ characters with uppercase, lowercase and special character" />
        <Field label="Confirm new password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoCapitalize="none" />
        {error ? <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View> : null}
        <Button label="Update password" onPress={() => void submit()} loading={saving} disabled={saving} size="lg" fullWidth />
        <Text style={styles.meta}>Changing the password signs out other active sessions.</Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontFamily: typography.body },
  errorBox: { backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: "#fecdd3", borderRadius: 12, padding: spacing.md },
  errorText: { color: colors.danger, fontSize: 12, fontFamily: typography.body },
});
