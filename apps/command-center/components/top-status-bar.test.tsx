import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const navState = vi.hoisted(() => ({ pathname: "/" }));
const opsState = vi.hoisted(() => ({
  operatorSession: null as null | {
    accessToken: string;
    expiresIn: number;
    tokenType: "Bearer";
    user: { userId: number; username: string; displayName: string | null; role: string };
  },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navState.pathname,
}));
vi.mock("./workspace-motion", () => ({
  WorkspaceLink: ({ href, children, ...props }: Record<string, unknown>) =>
    React.createElement("a", { href, ...props }, children as React.ReactNode),
}));
vi.mock("./sangga-brand", () => ({
  SanggaBrand: () => React.createElement("span", null, "SANGGA"),
}));
vi.mock("./operations-provider", () => ({
  getConnectionLabel: () => "Live updates active",
  useOperations: () => ({
    connection: "connected",
    error: null,
    operatorSession: opsState.operatorSession,
    signOut: vi.fn(),
  }),
}));

import { TopStatusBar } from "./top-status-bar";

describe("TopStatusBar role presentation", () => {
  it("renders Administrator role and Administration link only for ADMIN", () => {
    navState.pathname = "/";
    opsState.operatorSession = {
      accessToken: "adm-tok",
      expiresIn: 3600,
      tokenType: "Bearer",
      user: { userId: 1, username: "admin1", displayName: "Chief Admin", role: "ADMIN" },
    };

    const html = renderToStaticMarkup(React.createElement(TopStatusBar));
    expect(html).toContain("Administrator");
    expect(html).toContain("Chief Admin");
    expect(html).toContain('href="/admin"');
    expect(html).toContain("Administration");
    expect(html).not.toContain(">Operator<");
  });

  it("renders Dispatcher role and hides Administration link for OPERATOR", () => {
    navState.pathname = "/incidents";
    opsState.operatorSession = {
      accessToken: "op-tok",
      expiresIn: 3600,
      tokenType: "Bearer",
      user: { userId: 2, username: "disp1", displayName: "Desk Dispatcher", role: "OPERATOR" },
    };

    const html = renderToStaticMarkup(React.createElement(TopStatusBar));
    expect(html).toContain("Dispatcher");
    expect(html).toContain("Desk Dispatcher");
    expect(html).not.toContain('href="/admin"');
    expect(html).not.toContain("Administration");
  });
});
