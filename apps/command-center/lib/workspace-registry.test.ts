import { describe, expect, it } from "vitest";

import {
  getWorkspaceByPath,
  WORKSPACE_REGISTRY,
} from "./workspace-registry";

describe("operator workspace registry", () => {
  it("keeps the seven operator routes in the written product order", () => {
    expect(WORKSPACE_REGISTRY.map((workspace) => workspace.href)).toEqual([
      "/",
      "/overview",
      "/incidents",
      "/dispatches",
      "/resources",
      "/facilities",
      "/history",
    ]);
  });

  it("gives every workspace an accessible name, subtitle, and icon", () => {
    for (const workspace of WORKSPACE_REGISTRY) {
      expect(workspace.name).toMatch(/\S/);
      expect(workspace.subtitle).toMatch(/\S/);
      expect(workspace.icon).toBeDefined();
    }
  });

  it("resolves the root workspace and treats unknown paths as absent", () => {
    expect(getWorkspaceByPath("/")?.name).toBe("Live Operations");
    expect(getWorkspaceByPath("/missing")).toBeUndefined();
  });
});
