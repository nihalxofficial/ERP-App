import { Platform } from "react-native";

export const colors = {
  background: "#f5f6fa",
  surface: "#ffffff",
  surfaceMuted: "#f8fafc",
  surfacePressed: "#f1f5f9",
  border: "#e2e8f0",
  borderSoft: "#edf1f6",
  text: "#0f172a",
  textSecondary: "#475569",
  textMuted: "#94a3b8",
  primary: "#4f46e5",
  primaryPressed: "#4338ca",
  primarySoft: "#eef2ff",
  success: "#059669",
  successSoft: "#ecfdf5",
  warning: "#b45309",
  warningSoft: "#fffbeb",
  danger: "#e11d48",
  dangerSoft: "#fff1f2",
  info: "#0369a1",
  infoSoft: "#f0f9ff",
  courier: "#0f766e",
  courierSoft: "#f0fdfa",
  violet: "#6d28d9",
  violetSoft: "#f5f3ff",
  overlay: "rgba(15, 23, 42, 0.38)",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
} as const;

export const typography = {
  body: Platform.select({ ios: "System", android: "sans-serif", default: "System" }),
  medium: Platform.select({ ios: "System", android: "sans-serif-medium", default: "System" }),
  mono: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }),
} as const;

export type Tone =
  | "neutral"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "courier"
  | "violet";

export const toneStyles: Record<
  Tone,
  { bg: string; fg: string; border: string }
> = {
  neutral: { bg: colors.surfaceMuted, fg: colors.textSecondary, border: colors.border },
  primary: { bg: colors.primarySoft, fg: colors.primary, border: "#c7d2fe" },
  success: { bg: colors.successSoft, fg: colors.success, border: "#a7f3d0" },
  warning: { bg: colors.warningSoft, fg: colors.warning, border: "#fde68a" },
  danger: { bg: colors.dangerSoft, fg: colors.danger, border: "#fecdd3" },
  info: { bg: colors.infoSoft, fg: colors.info, border: "#bae6fd" },
  courier: { bg: colors.courierSoft, fg: colors.courier, border: "#99f6e4" },
  violet: { bg: colors.violetSoft, fg: colors.violet, border: "#ddd6fe" },
};

export function toneForStatus(status?: string | null): Tone {
  const value = (status || "").toLowerCase().replace(/[\s-]+/g, "_");
  if (
    ["completed", "delivered", "done", "present", "paid", "active", "success", "returned"].includes(
      value,
    )
  ) {
    return "success";
  }
  if (
    ["pending", "on_hold", "in_review", "hold", "steadfast_pending", "partial_delivered", "warning", "due"].includes(
      value,
    )
  ) {
    return "warning";
  }
  if (
    ["cancelled", "canceled", "failed", "suspended", "refunded", "out_of_stock", "error"].includes(
      value,
    )
  ) {
    return "danger";
  }
  if (["processing", "confirmed", "in_progress", "resend", "booked"].includes(value)) {
    return "info";
  }
  if (["delivery_processing", "cod_processing", "courier"].includes(value)) {
    return "courier";
  }
  if (["return", "return_requests", "returned_request"].includes(value)) {
    return "violet";
  }
  return "neutral";
}

export function labelize(value?: string | null): string {
  if (!value) return "—";
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}
