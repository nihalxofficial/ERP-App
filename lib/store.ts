import { appStorage } from "./auth";

const STORE_KEY = "erp_selected_store_id";

let activeStoreId: number | null = null;

export function getActiveStoreId(): number | null {
  return activeStoreId;
}

export function setActiveStoreIdInMemory(id: number | null): void {
  activeStoreId = id;
}

export async function loadStoredStoreId(): Promise<number | null> {
  try {
    const value = await appStorage.getItemAsync(STORE_KEY);
    const parsed = value ? Number(value) : NaN;
    activeStoreId = Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  } catch {
    activeStoreId = null;
  }
  return activeStoreId;
}

export async function saveStoredStoreId(id: number | null): Promise<void> {
  activeStoreId = id;
  try {
    if (id == null) {
      await appStorage.deleteItemAsync(STORE_KEY);
    } else {
      await appStorage.setItemAsync(STORE_KEY, String(id));
    }
  } catch {
    // keep in-memory selection even if secure storage fails
  }
}

export async function clearStoredStoreId(): Promise<void> {
  activeStoreId = null;
  try {
    await appStorage.deleteItemAsync(STORE_KEY);
  } catch {
    // ignore
  }
}
