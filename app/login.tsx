import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Boxes, LockKeyhole } from "lucide-react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";
import { useAuth } from "@/lib/app-context";
import { getErrorMessage } from "@/lib/format";
import { Button, Card, Field } from "@/components/ui";

export default function LoginScreen() {
  const { signIn, notice } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    <SafeAreaView style={styles.safe}>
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
            <View style={styles.brandRow}>
              <View style={styles.brandMark}>
                <Boxes size={22} color="#ffffff" strokeWidth={1.5} />
              </View>
              <Text style={styles.brandName}>ERP</Text>
            </View>

            <View style={styles.headingBlock}>
              <Text style={styles.heading}>Sign in to ERP</Text>
              <Text style={styles.subheading}>
                Orders, courier, scans and attendance in one place.
              </Text>
            </View>

            <Card style={styles.card}>
              {notice ? (
                <View style={styles.notice}>
                  <LockKeyhole size={15} color={colors.warning} strokeWidth={1.5} />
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
              />
              <Field
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Your password"
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={handleSubmit}
              />

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Button
                label="Sign in"
                onPress={handleSubmit}
                loading={submitting}
                disabled={submitting}
                size="lg"
                fullWidth
              />
            </Card>

            <Text style={styles.footer}>
              Accounts are created and managed by your administrator.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: spacing.xl,
  },
  container: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
    gap: spacing.xl,
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  brandName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
    fontFamily: typography.medium,
    letterSpacing: 0.5,
  },
  headingBlock: { gap: spacing.xs },
  heading: {
    color: colors.text,
    fontSize: 28,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  subheading: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: typography.body,
  },
  card: { gap: spacing.lg, padding: spacing.xl },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: radii.md,
    padding: spacing.md,
  },
  noticeText: {
    flex: 1,
    color: colors.warning,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.body,
  },
  error: {
    color: colors.danger,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.body,
  },
  footer: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: "center",
    lineHeight: 18,
    fontFamily: typography.body,
  },
});
