import { apiProbe } from "./api";
import type { AppUser } from "./types";

export const PERMISSION_KEYS = [
  "orders.view",
  "orders.edit",
  "courier.view",
  "courier.book",
  "courier.resend",
  "courier.scan",
  "courier.pickup",
  "products.view",
  "products.edit",
  "products.stock",
  "accounts.view",
  "accounts.edit",
  "stores.manage",
  "backup.manage",
  "reports.view",
  "notifications.view",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];
export type PermissionMap = Record<PermissionKey, boolean>;

export function emptyPermissions(): PermissionMap {
  return Object.fromEntries(PERMISSION_KEYS.map((key) => [key, false])) as PermissionMap;
}

export function allPermissions(): PermissionMap {
  return Object.fromEntries(PERMISSION_KEYS.map((key) => [key, true])) as PermissionMap;
}

export async function loadPermissions(user: AppUser): Promise<PermissionMap> {
  if (user.role === "admin") return allPermissions();

  const result = emptyPermissions();
  const checks: Array<{ key: PermissionKey; path: string; method?: "GET" | "POST" | "PATCH"; body?: unknown }> = [
    { key: "orders.view", path: "/orders?page=1&range=30days&status=any&sort=date-desc" },
    { key: "orders.edit", path: "/orders/0", method: "PATCH", body: { status: "__probe__" } },
    { key: "courier.view", path: "/courier?page=1&filter=all&range=all" },
    { key: "courier.book", path: "/courier/unbooked" },
    { key: "courier.resend", path: "/courier/resend", method: "POST", body: {} },
    { key: "courier.scan", path: "/scans/history?page=1&perPage=1&range=today" },
    { key: "courier.pickup", path: "/courier/police-stations" },
    { key: "products.view", path: "/products?page=1" },
    {
      key: "products.stock",
      path: "/products/0/stock",
      method: "PATCH",
      body: { direction: "__probe__", quantity: 0 },
    },
    { key: "accounts.view", path: "/accounts?range=30days" },
    {
      key: "accounts.edit",
      path: "/expenses",
      method: "POST",
      body: { category: "__probe__", amount: -1 },
    },
    { key: "reports.view", path: "/reports?range=30days" },
    { key: "stores.manage", path: "/stores" },
    { key: "notifications.view", path: "/notifications/count" },
    { key: "backup.manage", path: "/backups" },
  ];

  const outcomes = await Promise.all(
    checks.map(async (check) => {
      const allowed = await apiProbe(check.path, {
        method: check.method,
        body: check.body,
        skipStore: true,
      });
      return { key: check.key, allowed };
    }),
  );

  for (const outcome of outcomes) {
    result[outcome.key] = outcome.allowed;
  }

  return result;
}
