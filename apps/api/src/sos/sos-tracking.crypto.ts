import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;

export function getTrackingSecret(
  environment: NodeJS.ProcessEnv = process.env,
): string {
  const configured =
    environment.RESQCITY_TRACKING_SECRET?.trim() ||
    environment.RESQCITY_JWT_SECRET?.trim();
  return configured && configured.length > 0
    ? configured
    : 'resqcity-dev-tracking-secret';
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function deriveTrackingToken(
  sosReportId: number,
  clientReportId: string,
  environment: NodeJS.ProcessEnv = process.env,
): string {
  return createHmac('sha256', getTrackingSecret(environment))
    .update(`${sosReportId}:${clientReportId}`)
    .digest('hex');
}

export function sha256Matches(
  plaintext: string,
  expectedHexHash: string | null | undefined,
): boolean {
  if (!plaintext || !expectedHexHash) {
    return false;
  }
  const normalizedExpected = expectedHexHash.trim().toLowerCase();
  if (!SHA256_HEX_PATTERN.test(normalizedExpected)) {
    return false;
  }
  const candidate = Buffer.from(sha256Hex(plaintext), 'hex');
  const expected = Buffer.from(normalizedExpected, 'hex');
  return (
    candidate.length === expected.length && timingSafeEqual(candidate, expected)
  );
}
