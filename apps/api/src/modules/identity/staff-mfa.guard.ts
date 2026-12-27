import type { CanActivate, ExecutionContext} from "@nestjs/common";
import { HttpException, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { STAFF_ONLY_KEY, type RequestWithIdentity } from "./request.context";

/**
 * Staff routes (operations, finance, admin) require an aal2 session — the
 * Supabase TOTP factor (ADR 0002). AAL1 sign-ins are rejected with a clear
 * problem code so the client can route to the MFA challenge.
 */
@Injectable()
export class StaffMfaGuard implements CanActivate {
  // Explicit @Inject: Reflector must be a VALUE import for NestJS DI.
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const staffOnly = this.reflector.getAllAndOverride<boolean>(STAFF_ONLY_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!staffOnly) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithIdentity>();
    if (!request.identity) {
      return true; // RolesGuard owns the unauthenticated case.
    }
    if (request.identity.supabase.authenticatorLevel !== "aal2") {
      throw new HttpException(
        {
          code: "MFA_REQUIRED",
          message: "staff accounts must complete two-factor authentication",
        },
        403,
      );
    }
    return true;
  }
}
