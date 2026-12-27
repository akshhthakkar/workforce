import type { ProblemDetails } from "@workforce/types";

/**
 * Typed fetch wrapper for the Workforce API. Same-origin /api/v1 paths — the
 * multi-zone rewrite proxies to the API host. Errors surface as the RFC 7807
 * problem document the API returns.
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

const STAFF_ROLES = ["OPERATIONS", "FINANCE", "ADMIN"] as const;
export function isStaffRole(role: string): boolean {
  return (STAFF_ROLES as readonly string[]).includes(role);
}

function isProblem(value: unknown): value is ProblemDetails {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { status?: unknown }).status === "number" &&
    typeof (value as { requestId?: unknown }).requestId === "string"
  );
}

async function authHeaders(): Promise<Record<string, string>> {
  const { getSupabaseClient } = await import("./supabase-client");
  const session = await getSupabaseClient().auth.getSession();
  const token = session.data.session?.access_token ?? null;
  return token !== null ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Pages that need an account send the visitor where they can fix that.
 * /auth/me is exempt: the sign-in pages call it and handle failures themselves.
 */
function redirectIfNeeded(path: string, code: string | undefined): void {
  if (typeof window === "undefined" || path === "/auth/me") {
    return;
  }
  if (["UNAUTHENTICATED", "INVALID_TOKEN", "MFA_REQUIRED"].includes(code ?? "")) {
    window.location.assign("/sign-in");
  } else if (code === "PROFILE_INCOMPLETE") {
    window.location.assign("/business-onboarding");
  }
}

export async function apiFetch<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    method: init.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(await authHeaders()),
    },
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

/** Authenticated CSV download (a plain link cannot carry the bearer token). */
export async function downloadCsv(path: string, filename: string): Promise<void> {
  const response = await fetch(`/api/v1${path}`, { headers: await authHeaders() });
  if (!response.ok) {
    throw new Error(`CSV export failed with status ${response.status}`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
