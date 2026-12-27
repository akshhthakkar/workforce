import type { ProblemDetails } from "@workforce/types";

/**
 * Typed fetch wrapper for the Workforce API. Same-origin /api/v1 paths —
 * fetch never adds the /work basePath (multi-zone note in docs/dev-setup.md).
 * Errors surface as the RFC 7807 problem document the API returns.
 */
export class ApiError extends Error {
  readonly problem: ProblemDetails;

  constructor(problem: ProblemDetails) {
    super(problem.detail ?? problem.title);
    this.name = "ApiError";
    this.problem = problem;
  }
}

/** GET /auth/me shape — Supabase identity, app role once signed up. */
export interface AuthMe {
  email: string | null;
  appUser: { id: number; role: string } | null;
  profileKind: "worker" | "business" | null;
}

function isProblem(value: unknown): value is ProblemDetails {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { status?: unknown }).status === "number" &&
    typeof (value as { requestId?: unknown }).requestId === "string"
  );
}

/** The session token, or null: public pages must work without sign-in set up. */
async function accessToken(): Promise<string | null> {
  try {
    const { getSupabaseClient } = await import("./supabase-client");
    const session = await getSupabaseClient().auth.getSession();
    return session.data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

/**
 * Pages that need an account send the visitor where they can fix that.
 * /auth/me is exempt: the sign-in pages call it and handle failures themselves.
 */
function redirectIfNeeded(path: string, code: string | undefined): void {
  if (typeof window === "undefined" || path === "/auth/me") {
    return;
  }
  if (["UNAUTHENTICATED", "INVALID_TOKEN"].includes(code ?? "")) {
    window.location.assign("/work/sign-in");
  } else if (code === "PROFILE_INCOMPLETE") {
    window.location.assign("/work/onboarding");
  }
}

export async function apiFetch<T>(
  path: string,
  init: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const token = await accessToken();

  const response = await fetch(`/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token !== null ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
    ...(init.signal !== undefined ? { signal: init.signal } : {}),
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });

  const text = await response.text();
  const data: unknown = text.length > 0 ? JSON.parse(text) : null;

  if (!response.ok) {
    if (isProblem(data)) {
      redirectIfNeeded(path, data.code);
      throw new ApiError(data);
    }
    throw new Error(`API request failed with status ${response.status}`);
  }
  return data as T;
}
