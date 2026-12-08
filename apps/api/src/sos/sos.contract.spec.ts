import { describe, expect, it } from 'vitest';

import { validateSosPayload } from './sos.contract.js';

const validPayload = {
  clientReportId: '9f0b4d0a-4e3e-4e51-9a65-4f36b2d2c6c1',
  emergencyType: 'FIRE',
  peopleCount: 2,
  reportedAt: '2026-09-02T08:00:00.000Z',
  latitude: 14.676,
  longitude: 121.0437,
  gpsAccuracyMeters: 8.5,
  description: 'Smoke is visible near the east stairwell.',
};

describe('POST /api/sos payload contract', () => {
  it('accepts the complete M3 payload and preserves its API-facing fields', () => {
    const result = validateSosPayload(validPayload);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toMatchObject(validPayload);
    }
  });

  it('accepts every emergency type in the M2 reference set', () => {
    for (const emergencyType of [
      'FIRE',
      'FLOOD',
      'MEDICAL',
      'TRAPPED',
      'SUPPLIES',
      'OTHER',
    ]) {
      const result = validateSosPayload({ ...validPayload, emergencyType });

      expect(result.success, emergencyType).toBe(true);
    }
  });

  it('accepts the client id at its string boundary and optional fields when omitted', () => {
    const result = validateSosPayload({
      clientReportId: 'x'.repeat(64),
      emergencyType: 'OTHER',
      peopleCount: 1,
      reportedAt: '2026-09-02T08:00:00.000Z',
      latitude: 14.676,
      longitude: 121.0437,
    });

    expect(result.success).toBe(true);

    const tooLong = validateSosPayload({
      ...validPayload,
      clientReportId: 'x'.repeat(65),
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.errors as Record<string, string[]>).toEqual(
        expect.objectContaining({ clientReportId: expect.any(Array) }),
      );
    }
  });

  it('returns field-specific safe errors for invalid values and unknown keys', () => {
    const result = validateSosPayload({
      ...validPayload,
      clientReportId: 42,
      emergencyType: 'ALIEN',
      peopleCount: 1.5,
      reportedAt: '2099-01-01T00:00:00.000Z',
      latitude: 91,
      longitude: '121.0437',
      gpsAccuracyMeters: -1,
      description: 'x'.repeat(4_001),
      unexpected: true,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const errors = result.errors as Record<string, string[]>;
      expect(Object.keys(errors)).toEqual(
        expect.arrayContaining([
          'clientReportId',
          'emergencyType',
          'peopleCount',
          'reportedAt',
          'latitude',
          'longitude',
          'gpsAccuracyMeters',
          'description',
          'unknownKeys',
        ]),
      );

      for (const messages of Object.values(errors)) {
        expect(messages.every((message) => typeof message === 'string')).toBe(
          true,
        );
        expect(messages.join(' ')).not.toMatch(
          /password|secret|token|connection/i,
        );
      }
    }
  });

  it('requires paired coordinates and rejects malformed coordinate values', () => {
    const missingLongitude = validateSosPayload({
      ...validPayload,
      longitude: undefined,
    });
    const missingLatitude = validateSosPayload({
      ...validPayload,
      latitude: undefined,
    });

    expect(missingLongitude.success).toBe(false);
    expect(missingLatitude.success).toBe(false);

    const malformed = validateSosPayload({
      ...validPayload,
      latitude: Number.NaN,
      longitude: Number.POSITIVE_INFINITY,
    });

    expect(malformed.success).toBe(false);
    if (!malformed.success) {
      expect(malformed.errors as Record<string, string[]>).toEqual(
        expect.objectContaining({
          latitude: expect.any(Array),
          longitude: expect.any(Array),
        }),
      );
    }
  });

  it('rejects incorrect primitive types and future timestamps', () => {
    const result = validateSosPayload({
      clientReportId: null,
      emergencyType: 7,
      peopleCount: '2',
      reportedAt: '2099-01-01T00:00:00.000Z',
      latitude: '14.676',
      longitude: 121.0437,
      gpsAccuracyMeters: '8',
      description: 123,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors as Record<string, string[]>).toEqual(
        expect.objectContaining({
          clientReportId: expect.any(Array),
          emergencyType: expect.any(Array),
          peopleCount: expect.any(Array),
          reportedAt: expect.any(Array),
          latitude: expect.any(Array),
          gpsAccuracyMeters: expect.any(Array),
          description: expect.any(Array),
        }),
      );
    }
  });

  it('accepts optional trackingProof between 16 and 128 characters and rejects malformed proofs', () => {
    const validWithProof = validateSosPayload({
      ...validPayload,
      trackingProof: 'p'.repeat(16),
    });
    expect(validWithProof.success).toBe(true);

    const shortProof = validateSosPayload({ ...validPayload, trackingProof: 'short-proof' });
    expect(shortProof.success).toBe(false);

    const longProof = validateSosPayload({ ...validPayload, trackingProof: 'p'.repeat(129) });
    expect(longProof.success).toBe(false);

    const badProofType = validateSosPayload({ ...validPayload, trackingProof: 12345 });
    expect(badProofType.success).toBe(false);
  });
});
