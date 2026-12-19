import { getStoredLanguage, translateApiError } from "@/lib/i18n-core";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = "REQUEST_FAILED") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers,
      credentials: "same-origin",
      cache: "no-store"
    });
  } catch {
    throw new ApiError(translateApiError("NETWORK_ERROR", undefined, getStoredLanguage()), 0, "NETWORK_ERROR");
  }
  const payload = (await response.json().catch(() => null)) as { message?: string; error?: string } | null;
  if (!response.ok) {
    throw new ApiError(
      translateApiError(payload?.error, payload?.message, getStoredLanguage()),
      response.status,
      payload?.error || "REQUEST_FAILED"
    );
  }
  return payload as T;
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return apiRequest<T>(path, { method: "POST", body: JSON.stringify(body) });
}
