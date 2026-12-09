/**
 * Epoch milliseconds at which an access token stops being accepted, read from
 * its unverified `exp` claim. Used only to sign the operator out on time; the
 * API still verifies every token.
 */
export function accessTokenExpiresAt(accessToken: string): number | null {
  const payload = accessToken.split(".")[1];
  if (!payload) return null;
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === "number" && Number.isFinite(exp) ? exp * 1000 : null;
  } catch {
    return null;
  }
}
