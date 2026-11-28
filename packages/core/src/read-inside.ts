import { constants } from "node:fs";
import { open, realpath } from "node:fs/promises";
import { sep } from "node:path";

/**
 * Read a file that must be a regular file inside `root`, safely against a project command that swaps paths
 * while Ariamend reads. Checking a path and then opening it again by name would follow whatever link was
 * put there in between, for example one to /proc/self/environ. So the file is opened once without
 * following a final link, checked through the open handle, and read from that handle.
 */
export async function readInside(absolute: string, root: string): Promise<string> {
  const handle = await open(absolute, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    if (!(await handle.stat()).isFile()) throw new Error(`${absolute} is not a regular file`);
    // On Linux, where project commands can run as another user, the handle names the file it really opened,
    // whatever a folder on the way was swapped for.
    if (process.platform === "linux") {
      const opened = await realpath(`/proc/self/fd/${handle.fd}`);
      const inside = await realpath(root);
      if (!opened.startsWith(inside + sep)) throw new Error(`${absolute} is not inside ${root}`);
    }
    return await handle.readFile("utf8");
  } finally {
    await handle.close();
  }
}
