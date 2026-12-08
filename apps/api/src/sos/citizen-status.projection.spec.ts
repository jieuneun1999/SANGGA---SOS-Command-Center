import { describe, expect, it } from 'vitest';

import {
  CITIZEN_LIFECYCLE_STAGES,
  projectCitizenLifecycle,
  type CitizenReportLifecycleProjectionInput,
} from './citizen-status.projection.js';

function baseInput(
  overrides: Partial<CitizenReportLifecycleProjectionInput> = {},
): CitizenReportLifecycleProjectionInput {
  return {
    sosReportId: 101,
    sosReference: 'SOS-20261202-000101',
    emergencyType: 'FLOOD',
    peopleCount: 3,
    reportStatusCode: 'RECEIVED',
    reportedAt: '2026-12-02T08:00:00.000Z',
    receivedAt: '2026-12-02T08:00:02.000Z',
    reportUpdatedAt: '2026-12-02T08:00:02.000Z',
    incidents: [],
    dispatches: [],
    ...overrides,
  };
}

describe('projectCitizenLifecycle', () => {
  it('starts at RECEIVED and marks all later stages unreached for a new report', () => {
    const result = projectCitizenLifecycle(baseInput());

    expect(result.currentStage).toBe('RECEIVED');
    expect(result.stages.map((stage) => stage.stage)).toEqual([
      ...CITIZEN_LIFECYCLE_STAGES,
    ]);
    expect(result.stages).toEqual([
      {
        stage: 'RECEIVED',
        reached: true,
        reachedAt: '2026-12-02T08:00:02.000Z',
      },
      { stage: 'VERIFIED', reached: false, reachedAt: null },
      { stage: 'DISPATCHED', reached: false, reachedAt: null },
      { stage: 'EN_ROUTE', reached: false, reachedAt: null },
      { stage: 'ON_SCENE', reached: false, reachedAt: null },
      { stage: 'RESOLVED', reached: false, reachedAt: null },
    ]);
    expect(Object.keys(result).sort()).toEqual([
      'currentStage',
      'emergencyType',
      'peopleCount',
      'receivedAt',
      'reportedAt',
      'sosReference',
      'sosReportId',
      'stages',
      'updatedAt',
    ]);
  });

  it('reaches VERIFIED when report is VERIFIED or linked to an incident, ignoring RECOMMENDED dispatches', () => {
    const verified = projectCitizenLifecycle(
      baseInput({
        reportStatusCode: 'VERIFIED',
        reportUpdatedAt: '2026-12-02T08:02:00.000Z',
      }),
    );
    expect(verified.currentStage).toBe('VERIFIED');
    expect(verified.stages[1]).toEqual({
      stage: 'VERIFIED',
      reached: true,
      reachedAt: '2026-12-02T08:02:00.000Z',
    });

    const withRecommendedOnly = projectCitizenLifecycle(
      baseInput({
        reportStatusCode: 'LINKED',
        reportUpdatedAt: '2026-12-02T08:03:00.000Z',
        incidents: [
          {
            incidentId: 44,
            linkType: 'PRIMARY',
            linkedAt: '2026-12-02T08:03:00.000Z',
            statusCode: 'OPEN',
            openedAt: '2026-12-02T08:03:00.000Z',
            acknowledgedAt: null,
            resolvedAt: null,
            closedAt: null,
            updatedAt: '2026-12-02T08:03:00.000Z',
          },
        ],
        dispatches: [
          {
            dispatchId: 501,
            incidentId: 44,
            statusCode: 'RECOMMENDED',
            requestedAt: '2026-12-02T08:04:00.000Z',
            approvedAt: null,
            departedAt: null,
            arrivedAt: null,
            completedAt: null,
            updatedAt: '2026-12-02T08:04:00.000Z',
          },
        ],
      }),
    );
    expect(withRecommendedOnly.currentStage).toBe('VERIFIED');
    expect(withRecommendedOnly.stages[2].reached).toBe(false);
  });

  it('chooses highest non-cancelled progression across multiple dispatches and reverts when all dispatches are cancelled', () => {
    const incident = {
      incidentId: 44,
      linkType: 'PRIMARY',
      linkedAt: '2026-12-02T08:03:00.000Z',
      statusCode: 'IN_PROGRESS',
      openedAt: '2026-12-02T08:03:00.000Z',
      acknowledgedAt: '2026-12-02T08:03:30.000Z',
      resolvedAt: null,
      closedAt: null,
      updatedAt: '2026-12-02T08:08:00.000Z',
    };

    const multi = projectCitizenLifecycle(
      baseInput({
        reportStatusCode: 'LINKED',
        incidents: [incident],
        dispatches: [
          {
            dispatchId: 501,
            incidentId: 44,
            statusCode: 'CANCELLED',
            requestedAt: '2026-12-02T08:04:00.000Z',
            approvedAt: '2026-12-02T08:04:30.000Z',
            departedAt: '2026-12-02T08:05:00.000Z',
            arrivedAt: '2026-12-02T08:06:00.000Z',
            completedAt: null,
            updatedAt: '2026-12-02T08:06:30.000Z',
          },
          {
            dispatchId: 502,
            incidentId: 44,
            statusCode: 'APPROVED',
            requestedAt: '2026-12-02T08:04:00.000Z',
            approvedAt: '2026-12-02T08:05:00.000Z',
            departedAt: null,
            arrivedAt: null,
            completedAt: null,
            updatedAt: '2026-12-02T08:05:00.000Z',
          },
          {
            dispatchId: 503,
            incidentId: 44,
            statusCode: 'EN_ROUTE',
            requestedAt: '2026-12-02T08:04:00.000Z',
            approvedAt: '2026-12-02T08:05:10.000Z',
            departedAt: '2026-12-02T08:07:00.000Z',
            arrivedAt: null,
            completedAt: null,
            updatedAt: '2026-12-02T08:07:00.000Z',
          },
        ],
      }),
    );

    expect(multi.currentStage).toBe('EN_ROUTE');
    expect(multi.stages.find((s) => s.stage === 'DISPATCHED')?.reachedAt).toBe(
      '2026-12-02T08:05:00.000Z',
    );
    expect(multi.stages.find((s) => s.stage === 'EN_ROUTE')?.reachedAt).toBe(
      '2026-12-02T08:07:00.000Z',
    );
    expect(multi.stages.find((s) => s.stage === 'ON_SCENE')?.reached).toBe(
      false,
    );

    const allCancelled = projectCitizenLifecycle(
      baseInput({
        reportStatusCode: 'LINKED',
        incidents: [incident],
        dispatches: [
          {
            dispatchId: 501,
            incidentId: 44,
            statusCode: 'CANCELLED',
            requestedAt: '2026-12-02T08:04:00.000Z',
            approvedAt: '2026-12-02T08:04:30.000Z',
            departedAt: '2026-12-02T08:05:00.000Z',
            arrivedAt: null,
            completedAt: null,
            updatedAt: '2026-12-02T08:06:30.000Z',
          },
        ],
      }),
    );
    expect(allCancelled.currentStage).toBe('VERIFIED');
    expect(allCancelled.stages[2].reached).toBe(false);
  });

  it('never derives RESOLVED from COMPLETED dispatch alone and reverts if a resolved incident is reopened', () => {
    const completedDispatchOnly = projectCitizenLifecycle(
      baseInput({
        reportStatusCode: 'LINKED',
        incidents: [
          {
            incidentId: 44,
            linkType: 'PRIMARY',
            linkedAt: '2026-12-02T08:03:00.000Z',
            statusCode: 'IN_PROGRESS',
            openedAt: '2026-12-02T08:03:00.000Z',
            acknowledgedAt: '2026-12-02T08:03:30.000Z',
            resolvedAt: null,
            closedAt: null,
            updatedAt: '2026-12-02T08:15:00.000Z',
          },
        ],
        dispatches: [
          {
            dispatchId: 501,
            incidentId: 44,
            statusCode: 'COMPLETED',
            requestedAt: '2026-12-02T08:04:00.000Z',
            approvedAt: '2026-12-02T08:05:00.000Z',
            departedAt: '2026-12-02T08:07:00.000Z',
            arrivedAt: '2026-12-02T08:10:00.000Z',
            completedAt: '2026-12-02T08:14:00.000Z',
            updatedAt: '2026-12-02T08:14:00.000Z',
          },
        ],
      }),
    );
    expect(completedDispatchOnly.currentStage).toBe('ON_SCENE');
    expect(
      completedDispatchOnly.stages.find((s) => s.stage === 'RESOLVED')?.reached,
    ).toBe(false);

    const resolvedIncident = projectCitizenLifecycle(
      baseInput({
        reportStatusCode: 'LINKED',
        incidents: [
          {
            incidentId: 44,
            linkType: 'PRIMARY',
            linkedAt: '2026-12-02T08:03:00.000Z',
            statusCode: 'RESOLVED',
            openedAt: '2026-12-02T08:03:00.000Z',
            acknowledgedAt: '2026-12-02T08:03:30.000Z',
            resolvedAt: '2026-12-02T08:20:00.000Z',
            closedAt: null,
            updatedAt: '2026-12-02T08:20:00.000Z',
          },
        ],
        dispatches: [
          {
            dispatchId: 501,
            incidentId: 44,
            statusCode: 'COMPLETED',
            requestedAt: '2026-12-02T08:04:00.000Z',
            approvedAt: '2026-12-02T08:05:00.000Z',
            departedAt: '2026-12-02T08:07:00.000Z',
            arrivedAt: '2026-12-02T08:10:00.000Z',
            completedAt: '2026-12-02T08:14:00.000Z',
            updatedAt: '2026-12-02T08:14:00.000Z',
          },
        ],
      }),
    );
    expect(resolvedIncident.currentStage).toBe('RESOLVED');
    expect(resolvedIncident.stages[5]).toEqual({
      stage: 'RESOLVED',
      reached: true,
      reachedAt: '2026-12-02T08:20:00.000Z',
    });

    const reopenedIncident = projectCitizenLifecycle(
      baseInput({
        reportStatusCode: 'LINKED',
        incidents: [
          {
            incidentId: 44,
            linkType: 'PRIMARY',
            linkedAt: '2026-12-02T08:03:00.000Z',
            statusCode: 'IN_PROGRESS',
            openedAt: '2026-12-02T08:03:00.000Z',
            acknowledgedAt: '2026-12-02T08:03:30.000Z',
            resolvedAt: '2026-12-02T08:20:00.000Z',
            closedAt: null,
            updatedAt: '2026-12-02T08:25:00.000Z',
          },
        ],
        dispatches: [
          {
            dispatchId: 501,
            incidentId: 44,
            statusCode: 'COMPLETED',
            requestedAt: '2026-12-02T08:04:00.000Z',
            approvedAt: '2026-12-02T08:05:00.000Z',
            departedAt: '2026-12-02T08:07:00.000Z',
            arrivedAt: '2026-12-02T08:10:00.000Z',
            completedAt: '2026-12-02T08:14:00.000Z',
            updatedAt: '2026-12-02T08:14:00.000Z',
          },
        ],
      }),
    );
    expect(reopenedIncident.currentStage).toBe('ON_SCENE');
    expect(reopenedIncident.stages[5]).toEqual({
      stage: 'RESOLVED',
      reached: false,
      reachedAt: null,
    });
  });
});
