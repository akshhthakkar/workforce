import { Inject, Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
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
 * How long a verified token is trusted without asking Supabase again. This is
 * also the longest a revoked session keeps working on an instance.
 */
export const TOKEN_CACHE_TTL_MS = 30_000;
const TOKEN_CACHE_MAX_ENTRIES = 5_000;

/**
 * Verifies access tokens through Supabase's auth server (ADR 0002): the
 * signature is validated server-side with the publishable anon key, then the
 * `aal` claim is read locally for staff MFA enforcement. Successful checks are
 * cached briefly, keyed by a hash of the token; failures are never cached.
 */
@Injectable()
export class SupabaseAuthService implements SupabaseAuthPort {
  private readonly client: SupabaseClient | null;
  private readonly verified = new Map<string, { identity: SupabaseIdentity; until: number }>();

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
    const key = createHash("sha256").update(token).digest("base64");
    const cached = this.verified.get(key);
    if (cached !== undefined && cached.until > Date.now()) {
      return cached.identity;
    }
    this.verified.delete(key);
    const { data, error } = await this.client.auth.getUser(token);
    if (error !== null || data.user === null) {
      return null;
    }
    const claims = decodeJwtPayload(token);
    const identity: SupabaseIdentity = {
      id: data.user.id,
      email: data.user.email ?? null,
      authenticatorLevel: claims?.aal ?? null,
    };
    if (this.verified.size >= TOKEN_CACHE_MAX_ENTRIES) {
      this.verified.clear();
    }
    const expiresAt = claims?.exp === undefined ? Number.POSITIVE_INFINITY : claims.exp * 1000;
    this.verified.set(key, { identity, until: Math.min(Date.now() + TOKEN_CACHE_TTL_MS, expiresAt) });
    return identity;
  }
}
