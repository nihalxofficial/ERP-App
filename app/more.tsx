import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Activity,
  BadgePercent,
  BarChart3,
  BellRing,
  Boxes,
  Building2,
  CalendarClock,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  DatabaseBackup,
  KeyRound,
  LayoutGrid,
  MapPin,
  Package,
  PackageSearch,
  ReceiptText,
  RotateCcw,
  Settings,
  ShieldCheck,
  Store,
  Tags,
  Truck,
  UserRound,
  Users,
  Wallet,
  Flag,
  History,
  ScanLine,
  Send,
} from "lucide-react-native";
import {
  colors,
  radii,
  shadows,
  spacing,
  toneStyles,
  typography,
  type Tone,
} from "@/constants/theme";
import { useAuth } from "@/lib/app-context";
import { BackHeader, Card, Screen } from "@/components/ui";

type ModuleItem = {
  title: string;
  description: string;
  route: string;
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  tone: Tone;
  visible: boolean;
};

function ModuleCard({ item }: { item: ModuleItem }) {
  const router = useRouter();
  const palette = toneStyles[item.tone];
  const Icon = item.icon;
  return (
    <Pressable
      onPress={() => router.push(item.route as never)}
      accessibilityRole="button"
      accessibilityLabel={item.title}
      style={({ pressed }) => [styles.cardWrap, pressed && { opacity: 0.86 }]}
    >
      <Card style={styles.moduleCard}>
        <View style={[styles.iconBox, { backgroundColor: palette.iconBg }]}>
          <Icon size={18} color={palette.fg} strokeWidth={1.5} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.moduleTitle} numberOfLines={2}>
            {item.title}
          </Text>
          <Text style={styles.moduleDesc} numberOfLines={2}>
            {item.description}
          </Text>
        </View>
        <ChevronRight size={16} color={colors.textMuted} strokeWidth={1.5} />
      </Card>
    </Pressable>
  );
}

export default function MoreScreen() {
  const router = useRouter();
  const { user, can } = useAuth();
  const isAdmin = user?.role === "admin";

  const groups: Array<{ title: string; items: ModuleItem[] }> = [
    {
      title: "Commerce",
      items: [
        {
          title: "Customers",
          description: "Repeat buyers, cancellations, fraud score and notes",
          route: "/customers",
          icon: Users,
          tone: "primary",
          visible: can("orders.view"),
        },
        {
          title: "Products",
          description: "Read-only Woo catalog with ERP stock",
          route: "/products",
          icon: Boxes,
          tone: "violet",
          visible: can("products.view"),
        },
        {
          title: "Categories",
          description: "WooCommerce product categories",
          route: "/product-categories",
          icon: Tags,
          tone: "violet",
          visible: can("products.view"),
        },
        {
          title: "Courier pending",
          description: "Approved parcels with the rider",
          route: "/courier-pending",
          icon: Truck,
          tone: "courier",
          visible: can("courier.view"),
        },
        {
          title: "Courier manage",
          description: "Edit order and resend parcel",
          route: "/courier-resend",
          icon: Send,
          tone: "courier",
          visible: can("courier.resend"),
        },
        {
          title: "Returns",
          description: "SteadFast return requests",
          route: "/courier-returns",
          icon: RotateCcw,
          tone: "warning",
          visible: can("courier.view"),
        },
        {
          title: "Tracking",
          description: "Track by CID, invoice or tracking code",
          route: "/courier-track",
          icon: PackageSearch,
          tone: "courier",
          visible: can("courier.view"),
        },
        {
          title: "Pickups",
          description: "Request a SteadFast pickup",
          route: "/courier-pickups",
          icon: MapPin,
          tone: "courier",
          visible: can("courier.pickup"),
        },
        {
          title: "Reminders",
          description: "Exchange and reschedule follow-ups",
          route: "/courier-reminders",
          icon: BellRing,
          tone: "warning",
          visible: can("courier.view"),
        },
        {
          title: "Scan & restock",
          description: "Barcode scan returned parcels",
          route: "/(tabs)/scan",
          icon: ScanLine,
          tone: "primary",
          visible: can("courier.scan"),
        },
      ],
    },
    {
      title: "Accounts & reports",
      items: [
        {
          title: "Accounts overview",
          description: "Revenue, COGS, profit and monthly trend",
          route: "/accounts",
          icon: Wallet,
          tone: "success",
          visible: can("accounts.view"),
        },
        {
          title: "Expenses",
          description: "Expense entries, categories and return charges",
          route: "/accounts-expenses",
          icon: ReceiptText,
          tone: "danger",
          visible: can("accounts.view"),
        },
        {
          title: "Settlements",
          description: "SteadFast balance, COD in transit and payouts",
          route: "/accounts-settlements",
          icon: CreditCard,
          tone: "info",
          visible: can("accounts.view"),
        },
        {
          title: "Reports",
          description: "Sales, delivery, operations and employee performance",
          route: "/reports",
          icon: BarChart3,
          tone: "violet",
          visible: can("reports.view"),
        },
      ],
    },
    {
      title: "Team",
      items: [
        {
          title: "Employees",
          description: "Accounts, roles, status and employee details",
          route: "/employees",
          icon: Users,
          tone: "primary",
          visible: Boolean(user),
        },
        {
          title: "Team tasks",
          description: "Order and customer assignment queues",
          route: "/team-tasks",
          icon: ClipboardCheck,
          tone: "success",
          visible: can("orders.view"),
        },
        {
          title: "Attendance & tasks",
          description: "Check in/out and daily tasks",
          route: "/(tabs)/attendance",
          icon: CalendarClock,
          tone: "info",
          visible: Boolean(user),
        },
      ],
    },
    {
      title: "Settings",
      items: [
        {
          title: "General settings",
          description: "App name, contact and branding",
          route: "/settings-general",
          icon: Settings,
          tone: "neutral",
          visible: isAdmin,
        },
        {
          title: "Stores",
          description: "WooCommerce and SteadFast connections",
          route: "/settings-stores",
          icon: Store,
          tone: "courier",
          visible: isAdmin || can("stores.manage"),
        },
        {
          title: "Permissions",
          description: "Per-user permissions and store access",
          route: "/settings-permissions",
          icon: ShieldCheck,
          tone: "primary",
          visible: isAdmin,
        },
        {
          title: "Activity log",
          description: "Audit trail across every module",
          route: "/settings-activity",
          icon: History,
          tone: "neutral",
          visible: isAdmin,
        },
        {
          title: "Backup & restore",
          description: "Encrypted snapshots and schedule",
          route: "/backup",
          icon: DatabaseBackup,
          tone: "violet",
          visible: isAdmin && can("backup.manage"),
        },
        {
          title: "Information",
          description: "Profile details and store access",
          route: "/profile",
          icon: UserRound,
          tone: "info",
          visible: Boolean(user),
        },
        {
          title: "Password",
          description: "Change account password",
          route: "/settings-password",
          icon: KeyRound,
          tone: "neutral",
          visible: Boolean(user),
        },
      ],
    },
  ];

  return (
    <Screen>
      <BackHeader
        title="All modules"
        subtitle="Full ERP navigation based on your permissions"
        onBack={() => router.back()}
      />
      <Card style={styles.banner}>
        <LayoutGrid size={18} color={colors.primary} strokeWidth={1.5} />
        <Text style={styles.bannerText}>
          Only modules allowed for your account and selected store are shown.
        </Text>
      </Card>

      {groups.map((group) => {
        const visibleItems = group.items.filter((item) => item.visible);
        if (visibleItems.length === 0) return null;
        return (
          <View key={group.title} style={styles.section}>
            <Text style={styles.groupTitle}>{group.title}</Text>
            <View style={styles.grid}>
              {visibleItems.map((item) => (
                <ModuleCard key={item.title} item={item} />
              ))}
            </View>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  bannerText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    fontFamily: typography.body,
  },
  section: { gap: spacing.md },
  groupTitle: {
    color: colors.textMuted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.1,
    textTransform: "uppercase",
    fontFamily: typography.bold,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  cardWrap: { flexGrow: 1, flexBasis: 165, minWidth: 150 },
  moduleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  moduleTitle: {
    color: colors.text,
    fontSize: 12.5,
    fontWeight: "700",
    fontFamily: typography.bold,
  },
  moduleDesc: {
    color: colors.textMuted,
    fontSize: 10.5,
    lineHeight: 15,
    marginTop: 2,
    fontFamily: typography.body,
  },
});
