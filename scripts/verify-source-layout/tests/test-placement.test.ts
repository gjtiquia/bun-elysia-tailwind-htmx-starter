import { expect, test } from "bun:test";
import { join } from "node:path";
import { createTestDirectory } from "../../../tests/support/test-directory";

const entry = join(import.meta.dir, "../index.ts");

test("report tests without a matching sibling and suggest the local tests folder", async () => {
    const cwd = createTestDirectory();
    await Bun.write(join(cwd, "src/db/connection.ts"), "");
    await Bun.write(join(cwd, "src/db/connection.test.ts"), "");
    await Bun.write(join(cwd, "src/db/types.d.ts"), "");
    const misplaced = [
        "src/db/database-file.test.ts",
        "src/db/types.d.test.ts",
        "src/db/connection.test.test.ts",
        "src/features/books/connection.test.tsx",
        "src/lib/logger/format.test.mts",
        "scripts/db-backup/s3.test.cts",
    ];
    for (const file of misplaced) await Bun.write(join(cwd, file), "");

    const result = await Bun.$`bun ${entry}`.cwd(cwd).quiet().nothrow();
    expect(result.exitCode).toBe(1);
    const errors = result.stderr.toString();
    for (const file of misplaced) expect(errors).toContain(`${file}:`);
    expect(errors).toContain("src/db/tests/database-file.test.ts");
    expect(errors).not.toContain("src/db/connection.test.ts:");
});

test("reserve a matching name for the example beside the implementation", async () => {
    const cwd = createTestDirectory();
    await Bun.write(join(cwd, "src/db/connection.ts"), "");
    await Bun.write(join(cwd, "src/db/tests/connection.test.ts"), "");

    const result = await Bun.$`bun ${entry}`.cwd(cwd).quiet().nothrow();
    expect(result.exitCode).toBe(1);
    expect(result.stderr.toString()).toContain(
        "src/db/tests/connection.test.ts:",
    );
    expect(result.stderr.toString()).toContain("src/db/connection.test.ts");
});

test("other Bun test suffixes cannot bypass the placement check", async () => {
    const cwd = createTestDirectory();
    const files = [
        "src/db/notes.spec.ts",
        "src/db/notes_test.ts",
        "src/db/notes_spec.ts",
    ];
    for (const file of files) await Bun.write(join(cwd, file), "");

    const result = await Bun.$`bun ${entry}`.cwd(cwd).quiet().nothrow();
    expect(result.exitCode).toBe(1);
    for (const file of files) expect(result.stderr.toString()).toContain(file);
    expect(result.stderr.toString()).toContain(".test.ts");
});
