import { expect, test } from "bun:test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createDatabaseProject } from "../../../tests/support/database-project";
import { createDatabaseServiceAsync } from "../index";

const testDatabaseModule = JSON.stringify(
    join(import.meta.dir, "../../../tests/support/test-database.ts"),
);

test("invalid paths return the filesystem error even if no promise was created", async () => {
    const { data, error } = await createDatabaseServiceAsync("invalid\0path");
    expect(data).toBeNull();
    expect(error).toBeInstanceOf(Error);
});

test("Drizzle and the app agree on literal spaces and percent escapes in database paths", () => {
    const { cwd, run, start } = createDatabaseProject();
    const filename = "with%20space.sqlite";
    writeFileSync(join(cwd, ".env"), `DB_FILE_NAME=${filename}\n`);

    const pushed = run(["run", "db:push"]);
    expect(pushed.exitCode, pushed.stderr).toBe(0);
    expect(existsSync(join(cwd, "with space.sqlite"))).toBe(false);

    // Validation must still use the file passed to startup, not a different path from dotenv.
    writeFileSync(join(cwd, ".env"), "DB_FILE_NAME=development.sqlite\n");
    writeFileSync(join(cwd, "development.sqlite"), "");
    const started = start(filename, { DOTENV_CONFIG_OVERRIDE: "true" });
    expect(started.exitCode, started.stderr).toBe(0);
});

test("test template creation never pushes to the development database with dotenv override enabled", () => {
    const { cwd, run } = createDatabaseProject();
    const developmentDatabase = join(cwd, "development.sqlite");
    writeFileSync(join(cwd, ".env"), "DB_FILE_NAME=development.sqlite\n");
    writeFileSync(developmentDatabase, "");

    const result = run(["--eval", `import ${testDatabaseModule}`], {
        DOTENV_CONFIG_OVERRIDE: "true",
    });

    expect(readFileSync(developmentDatabase)).toHaveLength(0);
    expect(result.exitCode, result.stderr).toBe(0);
});
