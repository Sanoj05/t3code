import { useMemo, useState } from "react";
import type { EnvironmentId, ProviderInstanceId } from "@t3tools/contracts";
import { useProjectFileQuery } from "../files/projectFilesQueryState";

// This is the same local file the orchestrator reads; never bundle personal profiles into the app.
const RESEARCH_PATH = "~/.codex/skills/t3-orchestrator/references/favourites.json";
const ARENA_PATH = "~/.codex/skills/t3-orchestrator/references/arena-rankings.json";

type RecordData = {
  provider: string;
  model: string;
  research?: {
    status?: string;
    checked?: string;
    sources?: string[];
    analysis?: { best_for?: string; limitations?: string; benchmark?: string };
  };
};

export function parseCapabilityEvidence(text: string, provider: string): RecordData[] {
  try {
    const entries: unknown = JSON.parse(text);
    if (!Array.isArray(entries)) return [];
    const str = (value: unknown) => (typeof value === "string" ? value : undefined);
    const obj = (value: unknown): Record<string, unknown> =>
      typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};
    return entries.flatMap((item): RecordData[] => {
      const entry = obj(item);
      if (entry.provider !== provider || typeof entry.model !== "string") return [];
      const research = obj(entry.research);
      const analysis = obj(research.analysis);
      return [
        {
          provider,
          model: entry.model,
          research: {
            status: str(research.status),
            checked: str(research.checked),
            sources: Array.isArray(research.sources)
              ? research.sources.filter((value): value is string => typeof value === "string")
              : [],
            analysis: {
              best_for: str(analysis.best_for),
              limitations: str(analysis.limitations),
              benchmark: str(analysis.benchmark),
            },
          },
        },
      ];
    });
  } catch {
    return [];
  }
}

type ArenaResult = { category: string; name: string; rank: number; date: string };
export function arenaMatches(text: string, model: string): ArenaResult[] {
  try {
    const data = JSON.parse(text);
    const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
    const target = key(model.split("/").at(-1) ?? model);
    if (!target || ["default", "auto"].includes(target)) return [];
    return Object.entries(data.categories ?? {}).flatMap(([category, rows]) =>
      Array.isArray(rows)
        ? rows.flatMap((row): ArenaResult[] => {
            if (!row || typeof row.model_name !== "string" || typeof row.rank !== "number")
              return [];
            const base = row.model_name.replace(
              /\s*\((?:minimal|low|medium|high|xhigh|max|ultra)\)\s*$/i,
              "",
            );
            return key(base) === target
              ? [
                  {
                    category,
                    name: row.model_name,
                    rank: row.rank,
                    date:
                      typeof row.leaderboard_publish_date === "string"
                        ? row.leaderboard_publish_date
                        : "unknown",
                  },
                ]
              : [];
          })
        : [],
    );
  } catch {
    return [];
  }
}

export function ModelCapabilityEvidence({
  environmentId,
  instanceId,
}: {
  environmentId: EnvironmentId;
  instanceId: ProviderInstanceId;
}) {
  const file = useProjectFileQuery(environmentId, "/", RESEARCH_PATH);
  const arena = useProjectFileQuery(environmentId, "/", ARENA_PATH);
  const [filter, setFilter] = useState("");
  const entries = useMemo(
    () => parseCapabilityEvidence(file.data?.contents ?? "", instanceId),
    [file.data?.contents, instanceId],
  );
  const filtered = entries.filter((entry) =>
    entry.model.toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <details className="mb-4 rounded-md border border-border p-3 text-xs">
      <summary className="cursor-pointer font-medium">
        Favourite model capabilities ({entries.length})
      </summary>
      <p className="my-2 text-muted-foreground">
        Local orchestrator research, matched by provider and model. Catalogue claims and benchmarks
        may not reflect this route or your account. Unknown means unverified.
      </p>
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <input
          aria-label="Search capability profiles"
          className="rounded border border-border bg-background px-2 py-1"
          placeholder="Search profiles"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
        <button
          type="button"
          className="underline"
          onClick={() => {
            file.refresh();
            arena.refresh();
          }}
        >
          Refresh research
        </button>
        <a
          href="https://arena.ai/leaderboard"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          Arena leaderboard
        </a>
      </div>
      {file.isPending ? (
        <p>Loading research…</p>
      ) : file.data?.truncated ? (
        <p>Research file is too large to display safely.</p>
      ) : file.error ? (
        <p>Research unavailable on this environment.</p>
      ) : filtered.length === 0 ? (
        <p>No matching favourite research. Other models are unassessed.</p>
      ) : (
        <div className="divide-y divide-border">
          {filtered.map((entry) => {
            const matches = arena.data?.truncated
              ? []
              : arenaMatches(arena.data?.contents ?? "", entry.model);
            const research = entry.research;
            const analysis = research?.analysis;
            const sources = Array.isArray(research?.sources)
              ? research.sources.filter(
                  (url): url is string => typeof url === "string" && /^https:\/\//i.test(url),
                )
              : [];
            return (
              <details key={entry.model} className="py-2">
                <summary className="cursor-pointer">
                  <span className="font-medium">{entry.model}</span>{" "}
                  <span className="text-muted-foreground">
                    · {research?.status ?? "unassessed"}
                  </span>
                </summary>
                <div className="mt-2 space-y-1 text-muted-foreground">
                  <p>
                    <strong>Best for:</strong> {analysis?.best_for || "Unknown"}
                  </p>
                  <p>
                    <strong>Limitations:</strong> {analysis?.limitations || "Unknown"}
                  </p>
                  <p>
                    <strong>Benchmark:</strong> {analysis?.benchmark || "Unverified"}
                  </p>
                  <p>
                    <strong>Arena:</strong>{" "}
                    {matches.length
                      ? matches
                          .map(
                            (match) =>
                              `${match.category} #${match.rank} (${match.name}; ${match.date})`,
                          )
                          .join(" · ")
                      : "No matching published result in snapshot"}
                  </p>
                  <p className="text-muted-foreground">
                    Arena results describe the named model and effort, not verification of this
                    provider route. Snapshot contains the first 100 dataset rows per category.
                  </p>
                  <p>
                    <strong>Checked:</strong> {research?.checked || "Unknown"}
                  </p>
                  {sources.length > 0 && (
                    <p>
                      Sources:{" "}
                      {sources.map((url, index) => (
                        <span key={url}>
                          {index > 0 ? " · " : ""}
                          <a className="underline" href={url} target="_blank" rel="noreferrer">
                            Source {index + 1}
                          </a>
                        </span>
                      ))}
                    </p>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </details>
  );
}
