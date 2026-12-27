import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthGuard } from "./auth.guard";
import { RolesGuard } from "./roles.guard";
import { StaffMfaGuard } from "./staff-mfa.guard";
import { SupabaseAuthService, SUPABASE_AUTH } from "./supabase-auth.service";

/**
 * Global auth layer: token verification plus the roles and staff-MFA guards
 * run on every route; @Public() opts out (health only). Tests override the
 * SUPABASE_AUTH token with a fake.
 */
@Global()
@Module({
  providers: [
    { provide: SUPABASE_AUTH, useClass: SupabaseAuthService },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: StaffMfaGuard },
  ],
  exports: [SUPABASE_AUTH],
})
export class IdentityModule {}
