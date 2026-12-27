import type { UserRole } from "@prisma/client";

/** Identity attached to every authenticated request by the AuthGuard. */
export interface SupabaseIdentity {
  /** Supabase auth.users id (uuid). */
  id: string;
  email: string | null;
  /** "aal1" or "aal2" (MFA); null when the claim is absent. */
  authenticatorLevel: string | null;
}

export interface AppUserRef {
  id: number;
  role: UserRole;
}

export interface AuthIdentity {
  supabase: SupabaseIdentity;
  /** Null until the user completes signup (workers/me or businesses/me). */
  appUser: AppUserRef | null;
}
