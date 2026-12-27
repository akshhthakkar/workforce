import { Inject, Injectable } from "@nestjs/common";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ENV } from "../../common/tokens";
import type { Env } from "../../config/env";
import { decodeJwtPayload } from "./jwt";
import type { SupabaseIdentity } from "./auth.types";

/** Token for the auth port so tests can substitute a fake. */
export const SUPABASE_AUTH = Symbol("SUPABASE_AUTH");

export interface SupabaseAuthPort {
  isConfigured(): boolean;
  /** Resolves the user behind an access token, or null when invalid. */
  verifyAccessToken(token: string): Promise<SupabaseIdentity | null>;
}

/**
 * Verifies access tokens through Supabase's auth server (ADR 0002): the
 * signature is validated server-side with the publishable anon key, then the
 * `aal` claim is read locally for staff MFA enforcement. Local JWKS
 * verification is a later optimization; correctness first, one network call
 * per authenticated request for now.
 */
@Injectable()
export class SupabaseAuthService implements SupabaseAuthPort {
  private readonly client: SupabaseClient | null;

  constructor(@Inject(ENV) env: Env) {
    this.client =
      env.SUPABASE_URL !== undefined && env.SUPABASE_ANON_KEY !== undefined
        ? createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        : null;
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  async verifyAccessToken(token: string): Promise<SupabaseIdentity | null> {
    if (this.client === null) {
      return null;
    }
    const { data, error } = await this.client.auth.getUser(token);
    if (error !== null || data.user === null) {
      return null;
    }
    return {
      id: data.user.id,
      email: data.user.email ?? null,
      authenticatorLevel: decodeJwtPayload(token)?.aal ?? null,
    };
  }
}
