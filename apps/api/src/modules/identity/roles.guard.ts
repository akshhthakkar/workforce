import type {
  CanActivate,
  ExecutionContext} from "@nestjs/common";
import {
  HttpException,
  Inject,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { UserRole } from "@prisma/client";
import { ROLES_KEY, type RequestWithIdentity } from "./request.context";

function roleProblem(status: number, code: string, message: string): HttpException {
  return new HttpException({ code, message }, status);
}

/**
 * Global authorization guard: enforces @Roles(...) per route. A signed-in
 * Supabase user without a users row is "profile incomplete", not forbidden —
 * the client redirects to onboarding.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  // Explicit @Inject: Reflector must be a VALUE import for NestJS DI.
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (required === undefined || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithIdentity>();
    if (!request.identity) {
      throw roleProblem(401, "UNAUTHENTICATED", "sign in to access this resource");
    }
    if (request.identity.appUser === null) {
      throw roleProblem(
        403,
        "PROFILE_INCOMPLETE",
        "complete your signup before accessing this resource",
      );
    }
    if (!required.includes(request.identity.appUser.role)) {
      throw roleProblem(403, "FORBIDDEN", "your role cannot access this resource");
    }
    return true;
  }
}
