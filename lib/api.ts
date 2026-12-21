import { getJwt, refreshJwt } from "./auth";
import { API_URL } from "./config";
import { getActiveStoreId } from "./store";

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  timeoutMs?: number;
  auth?: boolean;
  storeId?: number | null;
  skipStore?: boolean;
  headers?: Record<string, string>;
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function errorFromPayload(
  payload: unknown,
  status: number,
): { message: string; code?: string; details?: unknown } {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const details = record.details;
    const code =
      record.code && typeof record.code === "string"
        ? record.code
        : details && typeof details === "object" && "code" in details
          ? String((details as Record<string, unknown>).code)
          : undefined;
    const message =
      (typeof record.message === "string" && record.message) ||
      (typeof record.error === "string" && record.error) ||
      (typeof record.details === "string" && record.details) ||
      `Request failed (HTTP ${status}).`;
    return { message, code, details };
  }
  return { message: `Request failed (HTTP ${status}).` };
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const method = options.method || "GET";
  const auth = options.auth !== false;
  const url = `${API_URL}/api${path}`;
  let token = auth ? await getJwt() : null;

  const buildHeaders = (bearer: string | null): Record<string, string> => {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...(options.headers || {}),
    };
    if (bearer) headers.Authorization = `Bearer ${bearer}`;
    if (!options.skipStore) {
      const storeId =
        options.storeId !== undefined ? options.storeId : getActiveStoreId();
      if (storeId != null) headers["x-woo-store"] = String(storeId);
    }
    if (options.body !== undefined && !(options.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }
    return headers;
  };

  const send = async (bearer: string | null): Promise<Response> => {
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? 35000,
    );
    try {
      return await fetch(url, {
        method,
        headers: buildHeaders(bearer),
        body:
          options.body === undefined
            ? undefined
            : options.body instanceof FormData
              ? options.body
              : JSON.stringify(options.body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  let response: Response;
  try {
    response = await send(token);
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiError("Request timed out. Please try again.", 408);
    }
    throw new ApiError("Network request failed. Check your connection.", 0);
  }

  if (response.status === 401 && auth) {
    token = await refreshJwt();
    if (token) {
      try {
        response = await send(token);
      } catch {
        throw new ApiError("Network request failed. Check your connection.", 0);
      }
    }
  }

  const payload = await parseBody(response);

  if (response.status === 401 && auth) {
    unauthorizedHandler?.();
  }

  if (!response.ok) {
    const parsed = errorFromPayload(payload, response.status);
    throw new ApiError(parsed.message, response.status, parsed.code, parsed.details);
  }

  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    if (record.success === false) {
      const parsed = errorFromPayload(payload, response.status);
      throw new ApiError(parsed.message, response.status, parsed.code, parsed.details);
    }
    if ("data" in record) return record.data as T;
  }

  return payload as T;
}

export async function apiProbe(path: string, options: ApiRequestOptions = {}): Promise<boolean> {
  try {
    await apiRequest<unknown>(path, options);
    return true;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) throw error;
      if (error.status === 403) return false;
      if (error.status >= 400 && error.status < 500) return true;
    }
    return false;
  }
}
