import { expect, test } from "bun:test";
import { join } from "node:path";
import { createTestDirectory } from "../../tests/support/test-directory";

const entry = join(import.meta.dir, "index.ts");

test("allow the generated bundle and vendored HTMX", async () => {
    const cwd = createTestDirectory();
    await Bun.write(join(cwd, "src/frontend/public/index.js"), "");
    await Bun.write(join(cwd, "src/frontend/public/htmx.min.js"), "");
    await Bun.write(join(cwd, "scripts/export.ts"), "");
    const result = await Bun.$`bun ${entry}`.cwd(cwd).quiet().nothrow();
    expect(result.exitCode).toBe(0);
});

test("report every JavaScript source, even an empty file outside ESLint's inputs", async () => {
    const cwd = createTestDirectory();
    const invalid = [
        "other.config.cjs",
        "scripts/sub/export.mjs",
        "migrations/20260102030405-example/01-expand.js",
        "eslint/rules/extra.js",
        "src/frontend/public/extra.js",
        "tests/ui.jsx",
    ];
    for (const file of invalid) await Bun.write(join(cwd, file), "");

    const result = await Bun.$`bun ${entry}`.cwd(cwd).quiet().nothrow();
    expect(result.exitCode).toBe(1);
    for (const file of invalid)
        expect(result.stderr.toString()).toContain(file);
});
