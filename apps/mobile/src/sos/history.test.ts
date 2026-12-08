import { describe, expect, it } from "vitest";

import {
  getReportProgress,
  selectNewestSentRecord,
  sortQueueHistory,
} from "./history";
import type { QueueRecord } from "./types";

function record(
  overrides: Partial<QueueRecord> & Pick<QueueRecord, "clientReportId" | "status" | "updatedAt">,
): QueueRecord {
  const { clientReportId, status, updatedAt, ...rest } = overrides;
  return {
    clientReportId,
    payload: {
      clientReportId,
      emergencyType: "FIRE",
      peopleCount: 1,
      reportedAt: "2026-09-03T00:00:00.000Z",
      latitude: 14.676,
      longitude: 121.0437,
    },
    status,
    retryCount: 0,
    createdAt: updatedAt,
    updatedAt,
    ...rest,
  };
}

describe("mobile saved report history", () => {
  it("sorts all persisted records newest first and selects the newest sent report", () => {
    const oldSent = record({
      clientReportId: "sent-old",
      status: "SENT",
      updatedAt: "2026-09-03T01:00:00.000Z",
      serverId: 41,
      serverReference: "SOS-41",
    });
    const newestPending = record({
      clientReportId: "pending-new",
      status: "PENDING",
      updatedAt: "2026-09-03T03:00:00.000Z",
    });
    const newestSent = record({
      clientReportId: "sent-new",
      status: "SENT",
      updatedAt: "2026-09-03T02:00:00.000Z",
      serverId: 42,
      serverReference: "SOS-42",
    });

    expect(sortQueueHistory([oldSent, newestPending, newestSent]).map((item) => item.clientReportId)).toEqual([
      "pending-new",
      "sent-new",
      "sent-old",
    ]);
    expect(selectNewestSentRecord([oldSent, newestPending, newestSent])).toBe(newestSent);
  });

  it("maps local and all 6 observed backend lifecycle stages", () => {
    const sent = record({
      clientReportId: "sent",
      status: "SENT",
      updatedAt: "2026-09-03T02:00:00.000Z",
    });
    expect(getReportProgress(sent)).toBe("SUBMITTED");
    expect(getReportProgress(sent, "RECEIVED")).toBe("RECEIVED");
    expect(getReportProgress(sent, "VERIFIED")).toBe("VERIFIED");
    expect(getReportProgress(sent, "DISPATCHED")).toBe("DISPATCHED");
    expect(getReportProgress(sent, "EN_ROUTE")).toBe("EN_ROUTE");
    expect(getReportProgress(sent, "ON_SCENE")).toBe("ON_SCENE");
    expect(getReportProgress(sent, "RESOLVED")).toBe("RESOLVED");
    expect(getReportProgress(record({ clientReportId: "pending", status: "PENDING", updatedAt: sent.updatedAt }))).toBe("PENDING");
    expect(getReportProgress(record({ clientReportId: "error", status: "ERROR", updatedAt: sent.updatedAt }))).toBe("ERROR");
  });
});
