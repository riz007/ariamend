import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { type ModelClient, runFix } from "@ariamend/fix";
import { describe, expect, it } from "vitest";

// The whole fix pipeline against the real fixture, with a scripted model in place of the API:
// scans, triage, the agent loop, every gate including the build, and restoring the files. No spend.

const root = resolve(import.meta.dirname, "..");
const FILE = "src/components/ProductCard.tsx";
const OLD = "aria-pressed={saved}";

function scripted(edit: { oldString: string; newString: string }): ModelClient {
  let turn = 0;
  const usage = { input_tokens: 100, output_tokens: 20, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
  return async () => {
    turn++;
    const content =
      turn === 1
        ? [
            {
              type: "tool_use",
              id: "toolu_edit",
              name: "propose_edit",
              input: { path: FILE, ...edit, rationale: "The icon-only button had no accessible name." },
            },
          ]
        : [
            {
              type: "tool_use",
              id: `toolu_finish_${turn}`,
              name: "finish",
              input: { summary: "Named the wishlist button.", needsHumanReview: true },
            },
          ];
    return { model: "claude-fable-5-2", content, stop_reason: "tool_use", usage } as never;
  };
}

describe("react fixture fix run (scripted model)", () => {
  it("accepts a correct fix through every gate and leaves the files as they were", async () => {
    const original = await readFile(resolve(root, FILE), "utf8");
    const result = await runFix({
      cwd: root,
      dryRun: true,
      maxFixes: 1,
      client: scripted({
        oldString: OLD,
        newString: "aria-label={`Save ${product.name} to wishlist`}\n          aria-pressed={saved}",
      }),
    });
    if (!result.ok) throw new Error(result.error.message);

    const [outcome] = result.value.report.outcomes;
    const gates = outcome?.attempts.at(-1)?.gates ?? [];
    // On failure, say which gate stopped it and why: CI runners differ from a laptop.
    expect(outcome?.status, JSON.stringify(gates, null, 2)).toBe("accepted");
    expect(gates.map((gate) => `${gate.gate}:${gate.passed}`)).toEqual([
      "scope:true",
      "safety:true",
      "checks:true",
      "rescan:true",
      "visual:true",
      "build:true",
    ]);
    expect(gates.find((gate) => gate.gate === "visual")?.detail).toContain("4 fixed element(s) unchanged");
    expect(await readFile(resolve(root, FILE), "utf8")).toBe(original);
  });

  it("rejects visible text squeezed into the button, on the element check", async () => {
    const result = await runFix({
      cwd: root,
      dryRun: true,
      maxFixes: 1,
      client: scripted({
        oldString: "</svg>\n        </button>",
        newString: "</svg>\n          <span>Save</span>\n        </button>",
      }),
    });
    if (!result.ok) throw new Error(result.error.message);

    const [outcome] = result.value.report.outcomes;
    expect(outcome?.status).toBe("rejected");
    const visual = outcome?.attempts.flatMap((attempt) => attempt.gates).find((gate) => gate.gate === "visual");
    expect(visual).toMatchObject({ passed: false, detail: expect.stringContaining("must look the same") });
  });
});
