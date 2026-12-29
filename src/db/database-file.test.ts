import { expect, test } from "bun:test";
import { existsSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createTestDirectory } from "../../tests/support/test-directory";

const databaseModule = JSON.stringify(join(import.meta.dir, "index.ts"));
const testDatabaseModule = JSON.stringify(
    join(import.meta.dir, "../../tests/support/test-database.ts"),
);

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

function createDatabaseProject() {
    const cwd = createTestDirectory();
    for (const name of [
        "package.json",
        "drizzle.config.ts",
        "node_modules",
        "src",
    ]) {
        symlinkSync(join(import.meta.dir, "../..", name), join(cwd, name));
    }

    function run(args: string[], env?: Record<string, string>) {
        const result = Bun.spawnSync([process.execPath, ...args], {
            cwd,
            env: { PATH: process.env.PATH, TMPDIR: cwd, ...env },
        });
        return { exitCode: result.exitCode, stderr: result.stderr.toString() };
    }

    function start(filename: string, env?: Record<string, string>) {
        return run(
            [
                "--eval",
                `
            import { createDatabaseAsync } from ${databaseModule};
            const { data, error } = await createDatabaseAsync(${JSON.stringify(filename)});
            if (error) throw error;
            data.$client.close();
        `,
            ],
            env,
        );
    }

    return { cwd, run, start };
}
