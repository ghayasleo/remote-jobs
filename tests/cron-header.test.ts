import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cronHeaderPath, writeCronHeaderFile } from "@/lib/cron-header";

let dir = "";
afterEach(async () => {
  if (dir) await rm(dir, { recursive: true, force: true });
});

describe("the cron header file", () => {
  it("holds the bearer header, readable only by the account", async () => {
    dir = await mkdtemp(join(tmpdir(), "cron-"));
    expect(await writeCronHeaderFile(dir, "s3cret")).toBe(true);
    const path = cronHeaderPath(dir)!;
    expect(await readFile(path, "utf8")).toBe("Authorization: Bearer s3cret\n");
    expect((await stat(path)).mode & 0o777).toBe(0o600);
  });

  it("is rewritten when the secret changes, and tightened if it was loosened", async () => {
    dir = await mkdtemp(join(tmpdir(), "cron-"));
    const path = cronHeaderPath(dir)!;
    await writeFile(path, "Authorization: Bearer old\n", { mode: 0o644 });
    await writeCronHeaderFile(dir, "new");
    expect(await readFile(path, "utf8")).toBe("Authorization: Bearer new\n");
    expect((await stat(path)).mode & 0o777).toBe(0o600);
  });

  it("isn't written without a folder or a secret", async () => {
    expect(await writeCronHeaderFile(undefined, "s3cret")).toBe(false);
    dir = await mkdtemp(join(tmpdir(), "cron-"));
    expect(await writeCronHeaderFile(dir, undefined)).toBe(false);
    expect(cronHeaderPath(undefined)).toBeNull();
  });
});
