/** JWT payload fields this app reads after Supabase has verified the token. */
export interface JwtPayload {
  sub?: string;
  /** Authenticator assurance level: "aal1" passwordless, "aal2" with MFA. */
  aal?: string;
  /** Expiry, seconds since the epoch. */
  exp?: number;
}

/**
 * Decodes the payload segment of a JWT WITHOUT verifying the signature —
 * only safe after Supabase's auth server has validated the token. Used to
 * read claims (like `aal`) that `auth.getUser` does not return.
 */
export function decodeJwtPayload(token: string): JwtPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }
  const payloadSegment = parts[1];
  if (payloadSegment === undefined || payloadSegment.length === 0) {
    return null;
  }
  try {
    const json = Buffer.from(payloadSegment, "base64url").toString("utf8");
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    return parsed as JwtPayload;
  } catch {
    return null;
  }
}
