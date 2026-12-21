import { Platform } from "react-native";

export const colors = {
  background: "#f5f6fa",
  surface: "#ffffff",
  surfaceMuted: "#f8fafc",
  surfacePressed: "#f1f5f9",
  surfaceTranslucent: "rgba(255,255,255,0.9)",
  border: "#e2e8f0",
  borderSoft: "#eef2f7",
  borderStrong: "#cbd5e1",
  text: "#0f172a",
  textSecondary: "#475569",
  textMuted: "#94a3b8",
  primary: "#4f46e5",
  primaryPressed: "#4338ca",
  primarySoft: "#eef2ff",
  primaryBorder: "#c7d2fe",
  violet: "#7c3aed",
  violetPressed: "#6d28d9",
  violetSoft: "#f5f3ff",
  sky: "#0ea5e9",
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
  overlay: "rgba(15, 23, 42, 0.38)",
} as const;

export const gradients = {
  shell: ["#f7f8fd", "#f5f6fa", "#f4f7fb"] as const,
  auth: ["#fafaff", "#f4f5fb", "#f7f7fc"] as const,
  panel: ["rgba(255,255,255,0.97)", "rgba(255,255,255,0.86)"] as const,
  panelStrong: ["rgba(255,255,255,0.99)", "rgba(255,255,255,0.82)"] as const,
  primary: ["#4f46e5", "#4338ca"] as const,
  brand: ["#6366f1", "#8b5cf6", "#38bdf8"] as const,
  brandTile: ["#6366f1", "#7c3aed"] as const,
  accentBar: ["#6366f1", "#8b5cf6", "#38bdf8"] as const,
};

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
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 32,
  full: 999,
} as const;

export const shadows = {
  card: {
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 2,
  },
  soft: {
    shadowColor: "#4338ca",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 4,
  },
  primary: {
    shadowColor: "#4f46e5",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 4,
  },
} as const;

export const typography = {
  body: Platform.select({ ios: "System", android: "sans-serif", default: "System" }),
  medium: Platform.select({ ios: "System", android: "sans-serif-medium", default: "System" }),
  bold: Platform.select({ ios: "System", android: "sans-serif-medium", default: "System" }),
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
  { bg: string; fg: string; border: string; iconBg: string }
> = {
  neutral: {
    bg: colors.surfaceMuted,
    fg: colors.textSecondary,
    border: colors.border,
    iconBg: "#f1f5f9",
  },
  primary: {
    bg: colors.primarySoft,
    fg: colors.primary,
    border: "#c7d2fe",
    iconBg: "#eef2ff",
  },
  success: {
    bg: colors.successSoft,
    fg: colors.success,
    border: "#a7f3d0",
    iconBg: "#ecfdf5",
  },
  warning: {
    bg: colors.warningSoft,
    fg: colors.warning,
    border: "#fde68a",
    iconBg: "#fffbeb",
  },
  danger: {
    bg: colors.dangerSoft,
    fg: colors.danger,
    border: "#fecdd3",
    iconBg: "#fff1f2",
  },
  info: {
    bg: colors.infoSoft,
    fg: colors.info,
    border: "#bae6fd",
    iconBg: "#f0f9ff",
  },
  courier: {
    bg: colors.courierSoft,
    fg: colors.courier,
    border: "#99f6e4",
    iconBg: "#f0fdfa",
  },
  violet: {
    bg: colors.violetSoft,
    fg: colors.violet,
    border: "#ddd6fe",
    iconBg: "#f5f3ff",
  },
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

export function microLabel(color: string = colors.textMuted) {
  return {
    color,
    fontSize: 10,
    fontWeight: "700" as const,
    letterSpacing: 1.1,
    textTransform: "uppercase" as const,
    fontFamily: typography.bold,
  };
}
