import { describe, expect, it, vi } from "vitest";

import { createSosQueueCoordinator } from "./queue.js";

type SosPayload = {
  clientReportId: string;
  emergencyType: string;
  peopleCount: number;
  reportedAt: string;
  latitude: number;
  longitude: number;
  gpsAccuracyMeters?: number;
  description?: string;
  trackingProof?: string;
};

type QueueStatus = "PENDING" | "SENT" | "ERROR";

type QueueRecord = {
  clientReportId: string;
  payload: SosPayload;
  status: QueueStatus;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
  serverId?: number;
  serverReference?: string;
  errorCode?: string;
  trackingProof?: string;
  trackingToken?: string;
};

type QueueStore = {
  savePending: (record: QueueRecord) => Promise<QueueRecord>;
  update: (
    clientReportId: string,
    patch: Partial<QueueRecord>,
  ) => Promise<QueueRecord>;
  listPending: () => Promise<QueueRecord[]>;
};

type TransportResponse = {
  id: number;
  reference: string;
};

const payload: SosPayload = {
  clientReportId: "9f0b4d0a-4e3e-4e51-9a65-4f36b2d2c6c1",
  emergencyType: "FIRE",
  peopleCount: 2,
  reportedAt: "2026-09-02T08:00:00.000Z",
  latitude: 14.676,
  longitude: 121.0437,
  gpsAccuracyMeters: 8.5,
  description: "Smoke is visible near the east stairwell.",
};

function makeRecord(overrides: Partial<QueueRecord> = {}): QueueRecord {
  return {
    clientReportId: payload.clientReportId,
    payload,
    status: "PENDING",
    retryCount: 0,
    createdAt: "2026-09-02T08:00:00.000Z",
    updatedAt: "2026-09-02T08:00:00.000Z",
    ...overrides,
  };
}

function makeStore(
  initial: QueueRecord[] = [],
): QueueStore & { records: Map<string, QueueRecord> } {
  const records = new Map(
    initial.map((record) => [record.clientReportId, record]),
  );
  const store: QueueStore & { records: Map<string, QueueRecord> } = {
    records,
    savePending: vi.fn(async (record) => {
      const existing = records.get(record.clientReportId);
      if (existing) {
        return existing;
      }
      records.set(record.clientReportId, record);
      return record;
    }),
    update: vi.fn(async (clientReportId, patch) => {
      const current = records.get(clientReportId);
      if (!current) {
        throw new Error(`Missing queue record: ${clientReportId}`);
      }
      const updated = {
        ...current,
        ...patch,
        updatedAt: patch.updatedAt ?? current.updatedAt,
      };
      records.set(clientReportId, updated);
      return updated;
    }),
    listPending: vi.fn(async () =>
      [...records.values()].filter((record) => record.status === "PENDING"),
    ),
  };
  return store;
}

function makeCoordinator(
  store: QueueStore,
  transport: { submit: (value: SosPayload) => Promise<TransportResponse> },
) {
  return createSosQueueCoordinator({
    clock: () => "2026-09-02T08:00:01.000Z",
    idFactory: () => "generated-client-id",
    store,
    transport,
  });
}

describe("durable mobile SOS queue contract", () => {
  it("persists PENDING before invoking transport and marks the same record SENT", async () => {
    const store = makeStore();
    const operationOrder: string[] = [];
    const transport = {
      submit: vi.fn(async (submitted: SosPayload) => {
        operationOrder.push("transport");
        expect(store.records.has(submitted.clientReportId)).toBe(true);
        expect(store.records.get(submitted.clientReportId)?.status).toBe(
          "PENDING",
        );
        return { id: 501, reference: "SOS-20260902-000501" };
      }),
    };
    store.savePending = vi.fn(async (record) => {
      operationOrder.push("persist");
      store.records.set(record.clientReportId, record);
      return record;
    });
    store.update = vi.fn(async (clientReportId, patch) => {
      operationOrder.push(`update:${patch.status}`);
      const updated = { ...store.records.get(clientReportId)!, ...patch };
      store.records.set(clientReportId, updated);
      return updated;
    });

    const result = await makeCoordinator(store, transport).submit(payload);

    expect(operationOrder).toEqual(["persist", "transport", "update:SENT"]);
    expect(result).toMatchObject({
      clientReportId: payload.clientReportId,
      status: "SENT",
      serverId: 501,
      serverReference: "SOS-20260902-000501",
    });
  });

  it("retains PENDING and increments retry metadata after a retriable transport failure", async () => {
    const store = makeStore();
    const transport = {
      submit: vi
        .fn()
        .mockRejectedValue(
          Object.assign(new Error("offline"), { retriable: true }),
        ),
    };

    const result = await makeCoordinator(store, transport).submit(payload);

    expect(result).toMatchObject({
      clientReportId: payload.clientReportId,
      status: "PENDING",
      retryCount: 1,
    });
    expect(store.update).toHaveBeenCalledWith(
      payload.clientReportId,
      expect.objectContaining({ status: "PENDING", retryCount: 1 }),
    );
    expect(store.records.get(payload.clientReportId)?.payload).toEqual(
      expect.objectContaining(payload),
    );
    expect(
      store.records.get(payload.clientReportId)?.payload.trackingProof?.length ?? 0,
    ).toBeGreaterThanOrEqual(16);
  });

  it("marks a non-retriable validation failure ERROR without losing the queue record", async () => {
    const store = makeStore();
    const transport = {
      submit: vi.fn().mockRejectedValue(
        Object.assign(new Error("invalid location"), {
          retriable: false,
          code: "VALIDATION",
        }),
      ),
    };

    const result = await makeCoordinator(store, transport).submit(payload);

    expect(result).toMatchObject({
      clientReportId: payload.clientReportId,
      status: "ERROR",
      errorCode: "VALIDATION",
    });
    expect(store.records.get(payload.clientReportId)).toEqual(
      expect.objectContaining({
        payload: expect.objectContaining(payload),
        status: "ERROR",
        errorCode: "VALIDATION",
      }),
    );
  });

  it("retries rows loaded after restart with the original clientReportId", async () => {
    const stored = makeRecord({ retryCount: 2 });
    const store = makeStore([stored]);
    const transport = {
      submit: vi.fn(async (submitted: SosPayload) => ({
        id: 502,
        reference: `SOS-${submitted.clientReportId}`,
      })),
    };

    const results = await makeCoordinator(store, transport).retryPending();

    expect(transport.submit).toHaveBeenCalledWith(
      expect.objectContaining({ clientReportId: stored.clientReportId }),
    );
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      clientReportId: stored.clientReportId,
      status: "SENT",
      retryCount: stored.retryCount,
    });
  });

  it("keeps duplicate submit attempts on one clientReportId and trackingProof, persisting trackingToken", async () => {
    const store = makeStore();
    const transport = {
      submit: vi
        .fn()
        .mockResolvedValue({
          id: 503,
          reference: "SOS-20260902-000503",
          trackingToken: "trk-503-durable-token",
        }),
    };
    const coordinator = makeCoordinator(store, transport);

    const first = await coordinator.submit(payload);
    const second = await coordinator.submit({
      ...payload,
      description: "retry after timeout",
    });

    expect(store.records).toHaveProperty("size", 1);
    const submittedProof = (transport.submit.mock.calls[0]?.[0] as SosPayload & { trackingProof?: string })?.trackingProof;
    expect(typeof submittedProof).toBe("string");
    expect(submittedProof!.length).toBeGreaterThanOrEqual(32);
    expect(transport.submit).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        clientReportId: payload.clientReportId,
        trackingProof: submittedProof,
      }),
    );
    expect(transport.submit).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        clientReportId: payload.clientReportId,
        trackingProof: submittedProof,
      }),
    );
    expect(first.trackingToken).toBe("trk-503-durable-token");
    expect(second.trackingToken).toBe("trk-503-durable-token");
  });
});
