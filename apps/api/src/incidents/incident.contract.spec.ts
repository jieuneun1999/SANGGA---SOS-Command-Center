import { describe, expect, it } from 'vitest';

import {
  parsePositiveIncidentId,
  validateCreateFromReportPayload,
  validateLinkReportPayload,
  validatePriorityPayload,
  validateStatusPayload,
} from './incident.contract.js';

describe('incident request contracts', () => {
  it('accepts the documented create-from-report shape and normalizes database codes', () => {
    expect(
      validateCreateFromReportPayload({
        sosReportId: 123,
        title: '  Flooding near creek ',
        summary: 'Water is rising.',
        priorityCode: 'high',
      }),
    ).toEqual({
      success: true,
      data: {
        sosReportId: 123,
        title: 'Flooding near creek',
        summary: 'Water is rising.',
        priorityCode: 'HIGH',
      },
    });
  });

  it('rejects a client actor identity and unknown create fields', () => {
    const result = validateCreateFromReportPayload({
      sosReportId: 123,
      title: 'Fire',
      summary: 'Smoke visible.',
      priorityCode: 'HIGH',
      actorUserId: 999,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors).toContain('body contains unsupported fields');
    }
  });

  it('rejects non-safe-positive ids and illegal package vocabularies', () => {
    expect(parsePositiveIncidentId('0')).toBeNull();
    expect(parsePositiveIncidentId('9007199254740992')).toBeNull();
    expect(parsePositiveIncidentId('12.5')).toBeNull();
    expect(parsePositiveIncidentId('12')).toBe(12);

    const link = validateLinkReportPayload({
      sosReportId: 1,
      linkType: 'MAYBE',
    });
    const priority = validatePriorityPayload({ priorityCode: 'URGENT' });
    const status = validateStatusPayload({
      statusCode: 'CANCELLED',
      changeReason: 'Not an incident status.',
    });

    expect(link.success).toBe(false);
    expect(priority.success).toBe(false);
    expect(status.success).toBe(false);
  });

  it('bounds status reasons and accepts the explicit incident lifecycle codes', () => {
    expect(
      validateStatusPayload({
        statusCode: 'acknowledged',
        changeReason: 'Operator confirmed the report.',
      }),
    ).toEqual({
      success: true,
      data: {
        statusCode: 'ACKNOWLEDGED',
        changeReason: 'Operator confirmed the report.',
      },
    });

    const tooLong = validateStatusPayload({
      statusCode: 'ACKNOWLEDGED',
      changeReason: 'x'.repeat(1001),
    });
    expect(tooLong.success).toBe(false);
  });
});
