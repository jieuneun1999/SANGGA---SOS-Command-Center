import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { OperationsClient } from "../lib/operations-client";
import { IntelligencePanel } from "./intelligence-panel";

describe("IntelligencePanel authority boundaries", () => {
  it("renders separate advisory, human verification, and dispatch authority badges plus direct fallback control", () => {
    const mockClient = {
      fetchReportIntelligence: vi.fn(async () => {
        throw new Error("not awaited in SSR");
      }),
      retryReportIntelligence: vi.fn(),
      runReportIntelligenceOnce: vi.fn(),
    } as unknown as OperationsClient;

    const html = renderToStaticMarkup(
      React.createElement(IntelligencePanel, {
        alert: {
          id: "7001",
          reference: "SOS-7001",
          emergencyType: "FLOOD",
          peopleCount: 4,
          status: "RECEIVED",
          latitude: 14.676,
          longitude: 121.05,
        },
        dispatch: null,
        client: mockClient,
        reconciliationVersion: 0,
        selectedTeamId: null,
        onSelectTeam: vi.fn(),
      }),
    );

    expect(html).toContain("Automated Assessment (Advisory)");
    expect(html).toContain("Human Verification");
    expect(html).toContain("Pending (RECEIVED)");
    expect(html).toContain("Approved Dispatch");
    expect(html).toContain("Not Approved");
    expect(html).toContain("Retry Queue");
    expect(html).toContain("Run Direct Assessment");
    expect(html).toContain("Direct Backend Fallback");
  });
});
