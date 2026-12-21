import React from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AlertCircle, Check, ChevronLeft, Inbox, Search, X } from "lucide-react-native";
import { colors, radii, spacing, toneStyles, typography, type Tone } from "@/constants/theme";

export type IconComponent = React.ComponentType<{
  size?: number;
  color?: string;
  strokeWidth?: number;
}>;

export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  contentStyle,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const content = (
    <View style={styles.pageFrame}>
      <View style={[styles.pageInner, !scroll && styles.flex]}>{children}</View>
    </View>
  );

  if (!scroll) {
    return (
      <SafeAreaView edges={["top"]} style={styles.safe}>
        {content}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scrollContent, contentStyle]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={Boolean(refreshing)}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          ) : undefined
        }
      >
        <View style={styles.pageFrame}>
          <View style={[styles.pageInner, contentStyle]}>{children}</View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function Card({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          style,
          pressed && { backgroundColor: colors.surfacePressed },
        ]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({
  title,
  action,
  subtitle,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.sectionTitleRow}>
      <View style={styles.flex}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon: Icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "ghost" | "danger" | "success" | "soft";
  size?: "sm" | "md" | "lg";
  icon?: IconComponent;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const isDisabled = disabled || loading;
  const palette = buttonPalette[variant];
  const height = size === "sm" ? 36 : size === "lg" ? 48 : 44;
  const fontSize = size === "sm" ? 12 : size === "lg" ? 15 : 14;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        {
          height,
          backgroundColor: pressed ? palette.pressedBg : palette.bg,
          borderColor: palette.border,
          opacity: isDisabled ? 0.55 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.color} />
      ) : Icon ? (
        <Icon size={16} color={palette.color} strokeWidth={1.5} />
      ) : null}
      <Text
        style={[
          styles.buttonLabel,
          { color: palette.color, fontSize },
          size === "sm" && { fontWeight: "600" },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const buttonPalette: Record<
  string,
  { bg: string; pressedBg: string; border: string; color: string }
> = {
  primary: {
    bg: colors.primary,
    pressedBg: colors.primaryPressed,
    border: colors.primary,
    color: "#ffffff",
  },
  secondary: {
    bg: colors.surface,
    pressedBg: colors.surfacePressed,
    border: colors.border,
    color: colors.textSecondary,
  },
  ghost: {
    bg: "transparent",
    pressedBg: colors.surfacePressed,
    border: "transparent",
    color: colors.textSecondary,
  },
  danger: {
    bg: colors.danger,
    pressedBg: "#be123c",
    border: colors.danger,
    color: "#ffffff",
  },
  success: {
    bg: colors.success,
    pressedBg: "#047857",
    border: colors.success,
    color: "#ffffff",
  },
  soft: {
    bg: colors.primarySoft,
    pressedBg: "#e0e7ff",
    border: "#c7d2fe",
    color: colors.primary,
  },
};

export function IconButton({
  icon: Icon,
  onPress,
  accessibilityLabel,
  badge,
  tone = "neutral",
}: {
  icon: IconComponent;
  onPress: () => void;
  accessibilityLabel: string;
  badge?: number;
  tone?: Tone;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && { backgroundColor: colors.surfacePressed },
      ]}
    >
      <Icon size={18} color={colors.textSecondary} strokeWidth={1.5} />
      {badge != null && badge > 0 ? (
        <View style={[styles.iconBadge, { backgroundColor: toneStyles[tone].fg }]}>
          <Text style={styles.iconBadgeText}>{badge > 99 ? "99+" : String(badge)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Badge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: Tone;
}) {
  const palette = toneStyles[tone];
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      <Text style={[styles.badgeText, { color: palette.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function StatusDot({ tone = "neutral" }: { tone?: Tone }) {
  return (
    <View
      style={[
        styles.statusDot,
        { backgroundColor: toneStyles[tone].fg },
      ]}
    />
  );
}

export function Chip({
  label,
  active = false,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && !active && { backgroundColor: colors.surfacePressed },
      ]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function ChipRow({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}
    >
      {children}
    </ScrollView>
  );
}

export function Field({
  label,
  error,
  helper,
  style,
  inputStyle,
  ...props
}: TextInputProps & {
  label?: string;
  error?: string | null;
  helper?: string;
  style?: StyleProp<ViewStyle>;
  inputStyle?: TextInputProps["style"];
}) {
  return (
    <View style={[styles.field, style]}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        {...props}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, props.multiline && styles.inputMultiline, inputStyle]}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
      {!error && helper ? <Text style={styles.fieldHelper}>{helper}</Text> : null}
    </View>
  );
}

export function SearchInput({
  value,
  onChangeText,
  placeholder = "Search",
  onSubmitEditing,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  onSubmitEditing?: () => void;
}) {
  return (
    <View style={styles.searchWrap}>
      <Search size={16} color={colors.textMuted} strokeWidth={1.5} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={styles.searchInput}
        returnKeyType="search"
        onSubmitEditing={onSubmitEditing}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {value.length > 0 ? (
        <Pressable onPress={() => onChangeText("")} accessibilityLabel="Clear search">
          <X size={16} color={colors.textMuted} strokeWidth={1.5} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <View style={styles.stateBox}>
      <ActivityIndicator color={colors.primary} />
      <Text style={styles.stateText}>{label}</Text>
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.stateBox}>
      <AlertCircle size={22} color={colors.danger} strokeWidth={1.5} />
      <Text style={styles.stateTitle}>Could not load</Text>
      <Text style={styles.stateText}>{message}</Text>
      {onRetry ? (
        <Button label="Try again" onPress={onRetry} variant="secondary" size="sm" />
      ) : null}
    </View>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <View style={styles.stateBox}>
      <Inbox size={22} color={colors.textMuted} strokeWidth={1.5} />
      <Text style={styles.stateTitle}>{title}</Text>
      {description ? <Text style={styles.stateText}>{description}</Text> : null}
      {action}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, mono && { fontFamily: typography.mono }]}>
        {value}
      </Text>
    </View>
  );
}

export function BackHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.backHeader}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        style={({ pressed }) => [
          styles.iconButton,
          pressed && { backgroundColor: colors.surfacePressed },
        ]}
      >
        <ChevronLeft size={20} color={colors.textSecondary} strokeWidth={1.5} />
      </Pressable>
      <View style={styles.flex}>
        <Text style={styles.backTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.backSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
    </View>
  );
}

export function Dialog({
  visible,
  title,
  description,
  onClose,
  children,
  footer,
}: {
  visible: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
              style={styles.modalClose}
            >
              <X size={18} color={colors.textMuted} strokeWidth={1.5} />
            </Pressable>
          </View>
          {description ? <Text style={styles.modalDescription}>{description}</Text> : null}
          {children}
          {footer ? <View style={styles.modalFooter}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

export function CheckBox({
  checked,
  onToggle,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      style={styles.checkRow}
    >
      <View style={[styles.checkBox, checked && styles.checkBoxChecked]}>
        {checked ? <Check size={12} color="#ffffff" strokeWidth={2} /> : null}
      </View>
      <Text style={styles.checkLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scrollContent: { paddingBottom: spacing.xxxl },
  pageFrame: { flex: 1, width: "100%", alignItems: "center" },
  pageInner: {
    width: "100%",
    maxWidth: 1080,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  sectionSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
    fontFamily: typography.body,
  },
  button: {
    borderRadius: radii.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  buttonLabel: {
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  fullWidth: { alignSelf: "stretch" },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBadgeText: {
    color: "#ffffff",
    fontSize: 9,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  badge: {
    borderRadius: radii.full,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    alignSelf: "flex-start",
    maxWidth: "100%",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  chipRow: { gap: spacing.sm, paddingVertical: 2, paddingRight: spacing.lg },
  chip: {
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  chipActive: { backgroundColor: colors.primarySoft, borderColor: "#c7d2fe" },
  chipText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "500",
    fontFamily: typography.medium,
  },
  chipTextActive: { color: colors.primary, fontWeight: "600" },
  field: { gap: spacing.xs },
  fieldLabel: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "500",
    fontFamily: typography.medium,
  },
  input: {
    minHeight: 44,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    fontSize: 14,
    fontFamily: typography.body,
  },
  inputMultiline: { minHeight: 88, textAlignVertical: "top" },
  fieldError: { color: colors.danger, fontSize: 11, fontFamily: typography.body },
  fieldHelper: { color: colors.textMuted, fontSize: 11, fontFamily: typography.body },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 44,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    paddingVertical: spacing.sm,
    fontFamily: typography.body,
  },
  stateBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  stateTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    fontFamily: typography.medium,
    textAlign: "center",
  },
  stateText: {
    color: colors.textMuted,
    fontSize: 12,
    textAlign: "center",
    fontFamily: typography.body,
    lineHeight: 18,
  },
  divider: { height: 1, backgroundColor: colors.borderSoft },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.lg,
    paddingVertical: 5,
  },
  infoLabel: {
    color: colors.textMuted,
    fontSize: 12,
    fontFamily: typography.body,
  },
  infoValue: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "500",
    fontFamily: typography.medium,
    flexShrink: 1,
    textAlign: "right",
  },
  backHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  backTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "600",
    fontFamily: typography.medium,
  },
  backSubtitle: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
    fontFamily: typography.body,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  modalCard: {
    width: "100%",
    maxWidth: 440,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.md,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "600",
    fontFamily: typography.medium,
    flex: 1,
  },
  modalClose: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  modalDescription: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: typography.body,
  },
  modalFooter: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
    marginTop: spacing.xs,
    flexWrap: "wrap",
  },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  checkBox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  checkBoxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontFamily: typography.body,
  },
});
