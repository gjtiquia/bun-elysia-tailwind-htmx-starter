import { expect, test } from "bun:test";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
    createProject,
    runScaffoldAsync,
    schema,
    timestamp,
} from "./scaffold-project";

test("does not replace an existing directory, even when it is empty", async () => {
    const cwd = createProject();
    const migration = join(cwd, "migrations", `${timestamp}-counter-integer`);
    mkdirSync(migration);

    const result = await runScaffoldAsync(cwd, ["counter-integer"]);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("already exists");
    expect(readdirSync(migration)).toEqual([]);
});

test("same-second runs conflict only when the names match", async () => {
    const cwd = createProject();

    const results = await Promise.all([
        runScaffoldAsync(cwd, ["counter-integer"]),
        runScaffoldAsync(cwd, ["counter-integer"]),
        runScaffoldAsync(cwd, ["add-index"]),
    ]);

    expect(results.map(({ exitCode }) => exitCode).sort()).toEqual([0, 0, 1]);
    expect(results[2]?.exitCode).toBe(0);
    expect(results.find(({ exitCode }) => exitCode === 1)?.stderr).toContain(
        "already exists",
    );
    const migrations = join(cwd, "migrations");
    expect(readdirSync(migrations).sort()).toEqual([
        `${timestamp}-add-index`,
        `${timestamp}-counter-integer`,
    ]);
    expect(
        readFileSync(
            join(migrations, `${timestamp}-counter-integer`, "00-schema.ts"),
        ),
    ).toEqual(schema);
});

test("a file added after directory creation is not overwritten or cleaned up", async () => {
    const cwd = createProject();
    const fault = join(cwd, "write-error.ts");
    writeFileSync(
        fault,
        `const fs = require("node:fs");
        const writeFileSync = fs.writeFileSync;
        fs.writeFileSync = (path, bytes, options) => {
            if (path.endsWith("00-schema.ts")) writeFileSync(path, "other writer");
            return writeFileSync(path, bytes, options);
        };
        require("node:module").syncBuiltinESMExports();`,
    );

    const result = await runScaffoldAsync(cwd, ["counter-integer"], fault);

    expect(result.exitCode).toBe(1);
    const directory = join("migrations", `${timestamp}-counter-integer`);
    expect(result.stderr).toContain(directory);
    expect(readFileSync(join(cwd, directory, "00-schema.ts"), "utf8")).toBe(
        "other writer",
    );
});
