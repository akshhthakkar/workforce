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
 * Metadata decorators with a single ClassDecorator signature. Nest's
 * `SetMetadata` returns an intersection type that TS 5.9's legacy decorator
 * resolution cannot apply to classes; writing the metadata directly through
 * the same `Reflect` channel Reflector reads keeps runtime behavior identical
 * and the types honest. `object` is the lint-clean structural stand-in for
 * lib.es5's `Function` decorator target.
 */
function classMetadata(key: string, value: unknown): ClassDecorator {
  return (target: object): void => {
    Reflect.defineMetadata(key, value, target);
  };
}

/** Marks a route as reachable without a Supabase session (health only). */
export const Public = (): ClassDecorator => classMetadata(PUBLIC_KEY, true);

/** Restricts a route to the given roles; profile signup must be complete. */
export const Roles = (...roles: UserRole[]): ClassDecorator =>
  classMetadata(ROLES_KEY, roles);

/**
 * Staff routes (operations, finance, admin) require an aal2 session — the
 * Supabase TOTP factor (ADR 0002). Applies the MFA guard and the marker the
 * guard reads. The cast is a static-type shim: applyDecorators' runtime value
 * is a valid class decorator, its published intersection type is not.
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
