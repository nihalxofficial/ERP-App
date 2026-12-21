import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { authClient, clearJwt, getJwt } from "./auth";
import { apiRequest, setUnauthorizedHandler } from "./api";
import {
  emptyPermissions,
  loadPermissions,
  type PermissionKey,
  type PermissionMap,
} from "./permissions";
import {
  clearStoredStoreId,
  getActiveStoreId,
  loadStoredStoreId,
  saveStoredStoreId,
  setActiveStoreIdInMemory,
} from "./store";
import type { AppUser, StoreOption } from "./types";
import { getErrorMessage } from "./format";

interface AuthContextValue {
  ready: boolean;
  user: AppUser | null;
  permissions: PermissionMap;
  notice: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  can: (key: PermissionKey) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

type SessionShape = {
  data?: { user?: AppUser | null } | null;
  error?: { message?: string } | null;
};

async function readSessionUser(): Promise<AppUser | null> {
  try {
    const result = (await authClient.getSession()) as unknown as SessionShape;
    return result?.data?.user || null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [permissions, setPermissions] = useState<PermissionMap>(emptyPermissions);
  const [notice, setNotice] = useState<string | null>(null);

  const resetAuth = useCallback(async () => {
    await clearJwt();
    await clearStoredStoreId();
    setActiveStoreIdInMemory(null);
    setUser(null);
    setPermissions(emptyPermissions());
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authClient.signOut();
    } catch {
      // local cleanup still proceeds
    }
    await resetAuth();
    setNotice(null);
  }, [resetAuth]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void resetAuth();
      setNotice("Your session expired. Sign in again.");
    });
    return () => setUnauthorizedHandler(null);
  }, [resetAuth]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadStoredStoreId();
      const sessionUser = await readSessionUser();
      if (cancelled) return;

      if (!sessionUser) {
        setUser(null);
        setReady(true);
        return;
      }

      if (sessionUser.role === "user") {
        await authClient.signOut().catch(() => undefined);
        await resetAuth();
        if (!cancelled) {
          setNotice("This account does not have dashboard access. Contact an administrator.");
          setReady(true);
        }
        return;
      }

      if (sessionUser.status !== "active") {
        await authClient.signOut().catch(() => undefined);
        await resetAuth();
        if (!cancelled) {
          setNotice("Your account is suspended. Contact the administrator.");
          setReady(true);
        }
        return;
      }

      try {
        const token = await getJwt(true);
        if (!token) {
          await resetAuth();
          if (!cancelled) setNotice("Session could not be verified. Sign in again.");
          return;
        }
        const loadedPermissions = await loadPermissions(sessionUser);
        if (!cancelled) {
          setUser(sessionUser);
          setPermissions(loadedPermissions);
        }
      } catch (error) {
        await resetAuth();
        if (!cancelled) setNotice(getErrorMessage(error, "Could not restore your session."));
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resetAuth]);

type SignInResultShape = {
  data?: { user?: AppUser | null; token?: string | null } | null;
  error?: { message?: string } | null;
};

  const signIn = useCallback(async (email: string, password: string) => {
    setNotice(null);
    const result = (await authClient.signIn.email({ email, password })) as unknown as SignInResultShape;
    if (result?.error) {
      throw new Error(result.error.message || "Sign in failed.");
    }

    const sessionUser = result?.data?.user || (await readSessionUser());
    if (!sessionUser) {
      throw new Error("Sign in failed. Please try again.");
    }
    if (sessionUser.role === "user") {
      await authClient.signOut().catch(() => undefined);
      throw new Error("This account does not have dashboard access. Contact an administrator.");
    }
    if (sessionUser.status !== "active") {
      await authClient.signOut().catch(() => undefined);
      throw new Error("Your account is suspended. Contact the administrator.");
    }

    const token = result?.data?.token || (await getJwt(true));
    if (!token) {
      await authClient.signOut().catch(() => undefined);
      await resetAuth();
      throw new Error(
        "Signed in, but could not create a session token. Check that the auth server is reachable.",
      );
    }

    try {
      const loadedPermissions = await loadPermissions(sessionUser);
      setUser(sessionUser);
      setPermissions(loadedPermissions);
      setNotice(null);
    } catch (error) {
      await authClient.signOut().catch(() => undefined);
      await resetAuth();
      throw new Error(getErrorMessage(error, "Could not load your permissions."));
    }
  }, [resetAuth]);

  const can = useCallback(
    (key: PermissionKey) => Boolean(permissions[key]),
    [permissions],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ ready, user, permissions, notice, signIn, signOut, can }),
    [ready, user, permissions, notice, signIn, signOut, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}

interface StoreContextValue {
  stores: StoreOption[];
  selectedStore: StoreOption | null;
  selectedStoreId: number | null;
  loading: boolean;
  loaded: boolean;
  error: string | null;
  selectStore: (id: number) => Promise<void>;
  refreshStores: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshStores = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const options = await apiRequest<StoreOption[]>("/stores/woo-options");
      setStores(options);
      const current = getActiveStoreId();
      if (current && options.some((option) => option.id === current)) {
        setSelectedStoreId(current);
      } else {
        setSelectedStoreId(null);
        if (current) await clearStoredStoreId();
      }
    } catch (err) {
      setError(getErrorMessage(err, "Could not load stores."));
      setStores([]);
    } finally {
      setLoaded(true);
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setStores([]);
      setSelectedStoreId(null);
      setLoaded(false);
      setLoading(false);
      setError(null);
      return;
    }
    void refreshStores();
  }, [user, refreshStores]);

  const selectStore = useCallback(
    async (id: number) => {
      if (!stores.some((store) => store.id === id)) return;
      await saveStoredStoreId(id);
      setSelectedStoreId(id);
    },
    [stores],
  );

  const selectedStore = useMemo(
    () => stores.find((store) => store.id === selectedStoreId) || null,
    [stores, selectedStoreId],
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      stores,
      selectedStore,
      selectedStoreId,
      loading,
      loaded,
      error,
      selectStore,
      refreshStores,
    }),
    [
      stores,
      selectedStore,
      selectedStoreId,
      loading,
      loaded,
      error,
      selectStore,
      refreshStores,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used inside StoreProvider");
  return context;
}
