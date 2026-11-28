import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Every dependency name and version the project declares, or undefined when package.json is missing or broken. */
export async function readDependencies(repoRoot: string): Promise<Record<string, string> | undefined> {
  try {
    const pkg: unknown = JSON.parse(await readFile(join(repoRoot, "package.json"), "utf8"));
    if (typeof pkg !== "object" || pkg === null) return undefined;
    const { dependencies, devDependencies } = pkg as { dependencies?: unknown; devDependencies?: unknown };
    const pick = (value: unknown) =>
      typeof value === "object" && value !== null
        ? Object.fromEntries(
            Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
          )
        : {};
    return { ...pick(devDependencies), ...pick(dependencies) };
  } catch {
    return undefined;
  }
}
