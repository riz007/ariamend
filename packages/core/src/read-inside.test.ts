import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readInside } from "./read-inside.js";

let dir: string;
let root: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "ariamend-read-"));
  root = join(dir, "project");
  await mkdir(join(root, "src"), { recursive: true });
  await writeFile(join(root, "src", "a.vue"), "<template />\n");
  await writeFile(join(dir, "secret"), "ANTHROPIC_API_KEY=sk-ant-not-real\n");
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe("readInside", () => {
  it("reads a regular file inside the root", async () => {
    expect(await readInside(join(root, "src", "a.vue"), root)).toBe("<template />\n");
  });

  it("refuses a file swapped for a link, wherever it points", async () => {
    await rm(join(root, "src", "a.vue"));
    await symlink(join(dir, "secret"), join(root, "src", "a.vue"));
    await expect(readInside(join(root, "src", "a.vue"), root)).rejects.toThrow();
  });

  it("refuses a folder", async () => {
    await expect(readInside(join(root, "src"), root)).rejects.toThrow();
  });

  it.runIf(process.platform === "linux")("refuses a folder on the way swapped for a link out of the root", async () => {
    await rm(join(root, "src"), { recursive: true });
    await mkdir(join(dir, "outside"));
    await writeFile(join(dir, "outside", "a.vue"), "outside\n");
    await symlink(join(dir, "outside"), join(root, "src"));
    await expect(readInside(join(root, "src", "a.vue"), root)).rejects.toThrow(/not inside/);
  });
});
