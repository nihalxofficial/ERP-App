import * as SecureStore from "expo-secure-store";
import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
import { jwtClient } from "better-auth/client/plugins";
import { APP_SCHEME, AUTH_URL } from "./config";

const JWT_KEY = "erp_jwt_token";

export const authClient = createAuthClient({
  baseURL: AUTH_URL,
  plugins: [
    expoClient({
      scheme: APP_SCHEME,
      storage: SecureStore,
      storagePrefix: "erp",
    }),
    jwtClient(),
  ],
});

let cachedJwt: string | null = null;

type AuthClientWithCookie = typeof authClient & {
  getCookie?: () => Promise<string>;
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

export async function refreshJwt(): Promise<string | null> {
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
    cachedJwt = token;
    if (token) {
      await SecureStore.setItemAsync(JWT_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(JWT_KEY);
    }
    return token;
  } catch {
    return null;
  }
}

export async function getJwt(force = false): Promise<string | null> {
  if (!force) {
    if (cachedJwt) return cachedJwt;
    const stored = await SecureStore.getItemAsync(JWT_KEY);
    if (stored) {
      cachedJwt = stored;
      return stored;
    }
  }
  return refreshJwt();
}

export async function clearJwt(): Promise<void> {
  cachedJwt = null;
  try {
    await SecureStore.deleteItemAsync(JWT_KEY);
  } catch {
    // ignore storage errors
  }
}
