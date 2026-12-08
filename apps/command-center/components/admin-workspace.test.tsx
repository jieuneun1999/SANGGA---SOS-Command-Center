import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const opsState = vi.hoisted(() => ({
  operatorSession: null as null | {
    accessToken: string;
    expiresIn: number;
    tokenType: "Bearer";
    user: { userId: number; username: string; displayName: string | null; role: string };
  },
}));

vi.mock("./workspace-motion", () => ({
  WorkspaceLink: ({ href, children, ...props }: Record<string, unknown>) =>
    React.createElement("a", { href, ...props }, children as React.ReactNode),
}));
vi.mock("./operations-provider", () => ({
  useOperations: () => ({
    client: {
      fetchAdminStaff: vi.fn(async () => []),
      fetchAdminResources: vi.fn(async () => []),
      fetchAdminAudit: vi.fn(async () => []),
    },
    operatorSession: opsState.operatorSession,
    operationalSnapshot: null,
    loadOperational: vi.fn(async () => undefined),
    reconcileSession: vi.fn(async () => opsState.operatorSession?.user ?? null),
    openLogin: vi.fn(),
    signOut: vi.fn(),
  }),
}));

import { AdminWorkspace } from "./admin-workspace";

describe("AdminWorkspace role gate", () => {
  it("blocks OPERATOR (Dispatcher) sessions with an explicit 403 state", () => {
    opsState.operatorSession = {
      accessToken: "op-tok",
      expiresIn: 3600,
      tokenType: "Bearer",
      user: { userId: 2, username: "disp1", displayName: "Desk Dispatcher", role: "OPERATOR" },
    };

    const html = renderToStaticMarkup(React.createElement(AdminWorkspace));
    expect(html).toContain("403 · Administrator access required");
    expect(html).toContain("Return to Live Operations");
    expect(html).not.toContain("Staff Accounts");
    expect(html).not.toContain("Resource Master Data");
  });

  it("renders Staff Accounts, Resource Master Data, and Administrative Audit tabs for ADMIN", () => {
    opsState.operatorSession = {
      accessToken: "adm-tok",
      expiresIn: 3600,
      tokenType: "Bearer",
      user: { userId: 1, username: "admin1", displayName: "Chief Admin", role: "ADMIN" },
    };

    const html = renderToStaticMarkup(React.createElement(AdminWorkspace));
    expect(html).toContain("Administration");
    expect(html).toContain("Staff Accounts");
    expect(html).toContain("Resource Master Data");
    expect(html).toContain("Administrative Audit");
  });
});
