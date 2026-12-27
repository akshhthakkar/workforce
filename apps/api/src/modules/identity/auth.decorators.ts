import "reflect-metadata";
import { SetMetadata, UseGuards, applyDecorators } from "@nestjs/common";
import type { UserRole } from "@prisma/client";
import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import {
  PUBLIC_KEY,
  ROLES_KEY,
  STAFF_ONLY_KEY,
  identityFromContext,
  requestIdFromContext,
} from "./request.context";
import type { AuthIdentity } from "./auth.types";
import { StaffMfaGuard } from "./staff-mfa.guard";

/**
 * Metadata decorators with explicit ClassDecorator signatures, applied at
 * CLASS level only: TS 5.9's legacy decorator resolution rejects Nest's
 * intersection-typed SetMetadata at class position and rejects class-typed
 * decorators at method position, so controllers split per role instead of
 * mixing method-level metadata (verified green across Stages 1-2).
 */
function classMetadata(key: string, value: unknown): ClassDecorator {
  return (target: object): void => {
    Reflect.defineMetadata(key, value, target);
  };
}

/** Marks every route in the controller as reachable without a session. */
export const Public = (): ClassDecorator => classMetadata(PUBLIC_KEY, true);

/** Restricts the whole controller to the given roles. */
export const Roles =
  (...roles: UserRole[]): ClassDecorator =>
  classMetadata(ROLES_KEY, roles);

/**
 * Staff controllers (operations, finance, admin) require an aal2 session —
 * the Supabase TOTP factor (ADR 0002). The cast is a static-type shim:
 * applyDecorators' runtime value is a valid class decorator, its published
 * intersection type is not.
 */
export function StaffOnly(): ClassDecorator {
  return applyDecorators(
    UseGuards(StaffMfaGuard),
    SetMetadata(STAFF_ONLY_KEY, true),
  ) as unknown as ClassDecorator;
}

/** The authenticated identity, attached by the global AuthGuard. */
export const CurrentIdentity = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthIdentity =>
    identityFromContext(context),
);

/** The correlated request id for audit rows. */
export const RequestId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string =>
    requestIdFromContext(context),
);
