import type {
  CanActivate,
  ExecutionContext} from "@nestjs/common";
import {
  HttpException,
  Inject,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import { PUBLIC_KEY, type RequestWithIdentity } from "./request.context";
import { SUPABASE_AUTH, type SupabaseAuthPort } from "./supabase-auth.service";

function authProblem(status: number, code: string, message: string): HttpException {
  return new HttpException({ code, message }, status);
}

/**
 * Global authentication guard (ADR 0002): validates the Supabase access
 * token, links it to the users row when one exists, and attaches the
 * identity every controller reads via @CurrentIdentity().
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    // Explicit @Inject so DI never depends on emitDecoratorMetadata —
    // the Reflector import must stay a VALUE import (not `import type`)
    // for NestJS to resolve it at runtime.
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(SUPABASE_AUTH) private readonly supabaseAuth: SupabaseAuthPort,
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    if (!this.supabaseAuth.isConfigured()) {
      throw authProblem(
        503,
        "SUPABASE_NOT_CONFIGURED",
        "SUPABASE_URL and SUPABASE_ANON_KEY must be set before authenticated routes can serve traffic",
      );
    }

    const request = context.switchToHttp().getRequest<RequestWithIdentity>();
    const header = request.headers.authorization;
    const token = typeof header === "string" && header.startsWith("Bearer ")
      ? header.slice("Bearer ".length)
      : null;
    if (token === null || token.length === 0) {
      throw authProblem(401, "UNAUTHENTICATED", "sign in to access this resource");
    }

    const supabaseIdentity = await this.supabaseAuth.verifyAccessToken(token);
    if (supabaseIdentity === null) {
      throw authProblem(401, "INVALID_TOKEN", "the access token is invalid or expired");
    }

    const appUser = await this.prisma.user.findUnique({
      where: { authUserId: supabaseIdentity.id },
      select: { id: true, role: true },
    });

    request.identity = { supabase: supabaseIdentity, appUser };
    return true;
  }
}
