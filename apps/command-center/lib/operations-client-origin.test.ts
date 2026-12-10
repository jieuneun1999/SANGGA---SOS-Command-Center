import { describe, expect, it } from "vitest";
import { resolveApiBaseUrl } from "./operations-client";

describe("resolveApiBaseUrl", () => {
  it("keeps the configured loopback API when the dashboard is opened locally", () => {
    expect(resolveApiBaseUrl("http://127.0.0.1:4400/", "127.0.0.1", "http://127.0.0.1:4401")).toBe("http://127.0.0.1:4400");
    expect(resolveApiBaseUrl("http://127.0.0.1:4400", "localhost", "http://localhost:4401")).toBe("http://127.0.0.1:4400");
  });

  it("uses the page's own origin when a loopback build is opened from a public host", () => {
    expect(resolveApiBaseUrl("http://127.0.0.1:4400", "demo.ngrok-free.app", "https://demo.ngrok-free.app"))
      .toBe("https://demo.ngrok-free.app");
  });

  it("never rewrites an API that is already public", () => {
    expect(resolveApiBaseUrl("https://api.example.test", "demo.ngrok-free.app", "https://demo.ngrok-free.app"))
      .toBe("https://api.example.test");
  });
});
