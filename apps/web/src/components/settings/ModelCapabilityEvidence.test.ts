import { describe, expect, it } from "vitest";
import { arenaMatches, parseCapabilityEvidence } from "./ModelCapabilityEvidence";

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

describe("Arena matching", () => {
  it("shows the tested effort and does not match a different variant", () => {
    const data = JSON.stringify({
      categories: {
        agent: [
          { model_name: "GPT-6.3 Astra (Max)", rank: 2, leaderboard_publish_date: "2026-12-22" },
        ],
      },
    });
    expect(arenaMatches(data, "gpt-6.3-astra")[0]?.name).toBe("GPT-6.3 Astra (Max)");
    expect(arenaMatches(data, "gpt-6.3-astra-mini")).toEqual([]);
    expect(arenaMatches(data, "default")).toEqual([]);
  });
});
