import { describe, expect, it } from "vitest";
import { parseCapabilityEvidence } from "./ModelCapabilityEvidence";

describe("model capability research", () => {
  it("matches the exact provider and keeps the exact model ID", () => {
    const profiles = JSON.stringify([
      {
        provider: "pi",
        model: "model/a",
        research: { status: "researched", analysis: { best_for: "Coding" } },
      },
      { provider: "opencode", model: "model/a" },
      { provider: "pi", model: "model/b" },
    ]);
    expect(parseCapabilityEvidence(profiles, "pi").map((entry) => entry.model)).toEqual([
      "model/a",
      "model/b",
    ]);
    expect(parseCapabilityEvidence(profiles, "pi")[0]?.research?.analysis?.best_for).toBe("Coding");
  });
  it("tolerates invalid and malformed local research", () => {
    expect(parseCapabilityEvidence("not json", "pi")).toEqual([]);
    expect(
      parseCapabilityEvidence(
        JSON.stringify([
          {
            provider: "pi",
            model: "x",
            research: { analysis: { best_for: { bad: true } }, sources: [42] },
          },
        ]),
        "pi",
      )[0]?.research?.analysis?.best_for,
    ).toBeUndefined();
  });
});
