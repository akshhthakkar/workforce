import type { ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import type { AuthIdentity } from "./auth.types";

/** Express request carrying identity and the request id. */
export interface RequestWithIdentity extends Request {
  identity?: AuthIdentity;
}

/** Routes marked with this skip authentication (health checks only). */
export const PUBLIC_KEY = "isPublicEndpoint";

/** Metadata for role-restricted routes. */
export const ROLES_KEY = "requiredRoles";

/** Metadata for routes that demand staff multi-factor authentication. */
export const STAFF_ONLY_KEY = "staffOnly";

/** Reads the identity the AuthGuard attached. Fails loudly on public routes. */
export function identityFromContext(context: ExecutionContext): AuthIdentity {
  const request = context.switchToHttp().getRequest<RequestWithIdentity>();
  if (!request.identity) {
    throw new Error(
      "no identity on request: the route is public or the AuthGuard did not run",
    );
  }
  return request.identity;
}

/** Reads the correlated request id set by the RequestIdInterceptor. */
export function requestIdFromContext(context: ExecutionContext): string {
  const request = context.switchToHttp().getRequest<{ requestId?: string }>();
  return request.requestId ?? "unassigned";
}
