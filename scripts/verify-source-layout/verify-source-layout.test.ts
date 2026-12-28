import { expect, test } from "bun:test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createTestDirectory } from "../../tests/support/test-directory";

const entry = join(import.meta.dir, "index.ts");

test("report misplaced files and directories at both roots in one run", async () => {
    const cwd = createTestDirectory();
    await Bun.write(join(cwd, "src/listen.ts"), "");
    await Bun.write(join(cwd, "src/lib/helpers.ts"), "");
    mkdirSync(join(cwd, "src/utils"));
    mkdirSync(join(cwd, "src/lib/format-date"));

    const result = await Bun.$`bun ${entry}`.cwd(cwd).quiet().nothrow();
    expect(result.exitCode).toBe(1);
    const errors = result.stderr.toString();
    expect(errors).toContain("src/listen.ts:");
    expect(errors).toContain("src/utils:");
    expect(errors).toContain("src/features/");
    expect(errors).toContain("src/lib/helpers.ts:");
    expect(errors).toContain("src/lib/format-date:");
    expect(errors).toContain("explicit approval");
});

test("allow new features and package internals without requiring unused directories", async () => {
    const cwd = createTestDirectory();
    await Bun.write(join(cwd, "src/features/server/listen.ts"), "");
    const withoutPackages = await Bun.$`bun ${entry}`
        .cwd(cwd)
        .quiet()
        .nothrow();
    expect(withoutPackages.exitCode).toBe(0);

    await Bun.write(join(cwd, "src/lib/logger/format.ts"), "");
    await Bun.write(join(cwd, "src/lib/README.md"), "");
    await Bun.write(join(cwd, "src/.DS_Store"), "");
    const withLogger = await Bun.$`bun ${entry}`.cwd(cwd).quiet().nothrow();
    expect(withLogger.exitCode).toBe(0);
});

test("a file cannot stand in for an approved directory or vice versa", async () => {
    const cwd = createTestDirectory();
    await Bun.write(join(cwd, "src/features"), "");
    await Bun.write(join(cwd, "src/lib/logger"), "");
    mkdirSync(join(cwd, "src/router.ts"));

    const result = await Bun.$`bun ${entry}`.cwd(cwd).quiet().nothrow();
    expect(result.exitCode).toBe(1);
    const errors = result.stderr.toString();
    expect(errors).toContain("src/features:");
    expect(errors).toContain("src/lib/logger:");
    expect(errors).toContain("src/router.ts:");
});
