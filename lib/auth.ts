import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
import { jwtClient } from "better-auth/client/plugins";
import { APP_SCHEME, AUTH_URL } from "./config";

const JWT_KEY = "erp_jwt_token";
const isWeb = Platform.OS === "web";

function webLocalStorage() {
  if (typeof globalThis === "undefined") return null;
  const candidate = (globalThis as { localStorage?: Storage }).localStorage;
  return candidate || null;
}

export const appStorage = {
  getItem(key: string): string | null {
    if (isWeb) {
      try {
        return webLocalStorage()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    }
    try {
      return SecureStore.getItem(key);
    } catch {
      return null;
    }
  },
  getItemAsync: async (key: string): Promise<string | null> => {
    if (isWeb) {
      try {
        return webLocalStorage()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    }
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    if (isWeb) {
      try {
        webLocalStorage()?.setItem(key, value);
      } catch {
        // ignore storage errors
      }
      return;
    }
    try {
      SecureStore.setItem(key, value);
    } catch {
      // ignore storage errors
    }
  },
  setItemAsync: async (key: string, value: string): Promise<void> => {
    if (isWeb) {
      try {
        webLocalStorage()?.setItem(key, value);
      } catch {
        // ignore storage errors
      }
      return;
    }
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {
      // ignore storage errors
    }
  },
  deleteItemAsync: async (key: string): Promise<void> => {
    if (isWeb) {
      try {
        webLocalStorage()?.removeItem(key);
      } catch {
        // ignore storage errors
      }
      return;
    }
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // ignore storage errors
    }
  },
};

export const authClient = createAuthClient({
  baseURL: AUTH_URL,
  plugins: [
    expoClient({
      scheme: APP_SCHEME,
      storage: appStorage,
      storagePrefix: "erp",
    }),
    jwtClient(),
  ],
});

let cachedJwt: string | null = null;

type AuthClientWithCookie = typeof authClient & {
  getCookie?: () => Promise<string>;
  $fetch?: (
    path: string,
    options?: Record<string, unknown>,
  ) => Promise<{ data?: unknown; error?: unknown } | unknown>;
};

async function readCookie(): Promise<string> {
  try {
    const client = authClient as AuthClientWithCookie;
    if (typeof client.getCookie === "function") {
      return (await client.getCookie()) || "";
    }
  } catch {
    return "";
  }
  return "";
}

function extractToken(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  if (typeof record.token === "string" && record.token) return record.token;
  if (record.data && typeof record.data === "object") {
    const nested = (record.data as Record<string, unknown>).token;
    if (typeof nested === "string" && nested) return nested;
  }
  return null;
}

async function storeJwt(token: string | null): Promise<void> {
  cachedJwt = token;
  if (token) {
    await appStorage.setItemAsync(JWT_KEY, token);
  } else {
    await appStorage.deleteItemAsync(JWT_KEY);
  }
}

export async function refreshJwt(): Promise<string | null> {
  const client = authClient as AuthClientWithCookie;

  // Preferred path: the Expo client plugin attaches the stored cookie and
  // expo-origin header automatically for every Better Auth endpoint.
  try {
    if (typeof client.$fetch === "function") {
      const result = await client.$fetch("/token", { method: "GET" });
      const token = extractToken(result);
      if (token) {
        await storeJwt(token);
        return token;
      }
    }
  } catch {
    // fall through to the manual cookie fetch
  }

  try {
    const cookie = await readCookie();
    const headers: Record<string, string> = {
      Accept: "application/json",
      "expo-origin": `${APP_SCHEME}://`,
    };
    if (cookie) headers.Cookie = cookie;
    const response = await fetch(`${AUTH_URL}/api/auth/token`, {
      method: "GET",
      headers,
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { token?: string };
    const token = payload?.token || null;
    if (token) await storeJwt(token);
    return token;
  } catch {
    return null;
  }
}

export async function getJwt(force = false): Promise<string | null> {
  if (!force) {
    if (cachedJwt) return cachedJwt;
    const stored = await appStorage.getItemAsync(JWT_KEY);
    if (stored) {
      cachedJwt = stored;
      return stored;
    }
  }
  return refreshJwt();
}

export async function clearJwt(): Promise<void> {
  await storeJwt(null);
}
