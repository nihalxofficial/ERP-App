export function notificationRoute(link?: string | null): string | null {
  if (!link) return null;
  const path = link.split("?")[0] || "";
  const orderMatch = path.match(/^\/orders\/(\d+)/);
  if (orderMatch) return `/order/${orderMatch[1]}`;
  if (path.startsWith("/orders")) return "/(tabs)/orders";
  if (path.startsWith("/courier")) return "/(tabs)/courier";
  if (path.startsWith("/employees")) return "/(tabs)/attendance";
  if (path.startsWith("/accounts") || path.startsWith("/reports")) return "/(tabs)";
  if (path.startsWith("/products")) return "/(tabs)";
  return null;
}
