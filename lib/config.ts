export const APP_SCHEME = "erpapp";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "https://api.innerxbd.com")
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/api$/, "");

export const AUTH_URL = (process.env.EXPO_PUBLIC_AUTH_URL || "https://erp.innerxbd.com")
  .trim()
  .replace(/\/+$/, "");
