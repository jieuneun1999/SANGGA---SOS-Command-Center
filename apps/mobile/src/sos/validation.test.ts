import { describe, expect, it } from "vitest";

import { validateSosForm } from "./validation.js";

const validForm = {
  clientReportId: "9f0b4d0a-4e3e-4e51-9a65-4f36b2d2c6c1",
  emergencyType: "FIRE",
  peopleCount: 2,
  reportedAt: "2026-09-02T08:00:00.000Z",
  latitude: 14.676,
  longitude: 121.0437,
  gpsAccuracyMeters: 8.5,
  description: "Smoke is visible near the east stairwell.",
};

describe("mobile SOS form validation contract", () => {
  it("mirrors the API-facing payload and accepts a complete report", () => {
    const result = validateSosForm(validForm);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual(validForm);
    }
  });

  it("returns accessible, field-specific errors for invalid user input", () => {
    const result = validateSosForm({
      ...validForm,
      emergencyType: "",
      peopleCount: 0,
      latitude: undefined,
      longitude: undefined,
      gpsAccuracyMeters: -1,
      reportedAt: "2099-01-01T00:00:00.000Z",
      description: "x".repeat(4_001),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toEqual(
        expect.objectContaining({
          emergencyType: expect.objectContaining({
            inputId: "emergencyType",
            message: expect.any(String),
          }),
          peopleCount: expect.objectContaining({
            inputId: "peopleCount",
            message: expect.any(String),
          }),
          latitude: expect.objectContaining({
            inputId: "location",
            message: expect.any(String),
          }),
          longitude: expect.objectContaining({
            inputId: "location",
            message: expect.any(String),
          }),
          gpsAccuracyMeters: expect.objectContaining({
            inputId: "locationAccuracy",
            message: expect.any(String),
          }),
          reportedAt: expect.objectContaining({
            inputId: "reportedAt",
            message: expect.any(String),
          }),
          description: expect.objectContaining({
            inputId: "description",
            message: expect.any(String),
          }),
        }),
      );
      expect(result.announcement).toMatch(/emergency|people|location|message/i);
    }
  });

  it("uses safe language and validates all M2 emergency categories", () => {
    for (const emergencyType of [
      "FIRE",
      "FLOOD",
      "MEDICAL",
      "TRAPPED",
      "SUPPLIES",
      "OTHER",
    ]) {
      expect(validateSosForm({ ...validForm, emergencyType }).ok).toBe(true);
    }

    const invalid = validateSosForm({
      ...validForm,
      emergencyType: "UNKNOWN",
      reportedAt: "2099-01-01T00:00:00.000Z",
      gpsAccuracyMeters: -1,
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.announcement).not.toMatch(
        /password|token|secret|connection/i,
      );
    }
  });
});
