import { expect, test } from "bun:test";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createTestDirectory } from "../../tests/support/test-directory";

const entry = join(import.meta.dir, "index.ts");
const timestamp = "20260102000405";
const schema = Buffer.from('throw new Error("Do not import schema");\r\n\0');

test("creates only a README and a byte-exact schema copy using UTC", async () => {
    const cwd = createProject();

    const result = await runScaffoldAsync(cwd, ["counter-integer"]);

    const folder = `${timestamp}-counter-integer`;
    const migration = join(cwd, "migrations", folder);
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(`Created ${join("migrations", folder)}`);
    expect(readdirSync(join(cwd, "migrations"))).toEqual([folder]);
    expect(readdirSync(migration).sort()).toEqual([
        "00-schema.ts",
        "README.md",
    ]);
    expect(readFileSync(join(migration, "README.md"), "utf8")).toStartWith(
        "# Counter integer\n",
    );
    expect(readFileSync(join(migration, "00-schema.ts"))).toEqual(schema);
});

test("rejects missing, extra, or unsafe names without creating a folder", async () => {
    const cwd = createProject();
    const invalidArgs = [
        [],
        ["counter", "integer"],
        ["../counter"],
        ["Counter-integer"],
        ["counter--integer"],
        ["counter-integer\n"],
    ];

    for (const args of invalidArgs) {
        const result = await runScaffoldAsync(cwd, args);
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain("Use one lowercase kebab-case name");
    }
    expect(readdirSync(join(cwd, "migrations"))).toEqual([]);
});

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

test("reports a missing schema without leaving output", async () => {
    const cwd = createProject({ hasSchema: false });

    const result = await runScaffoldAsync(cwd, ["counter-integer"]);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("src/db/schema.ts");
    expect(readdirSync(join(cwd, "migrations"))).toEqual([]);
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

function createProject({ hasSchema = true } = {}) {
    const cwd = createTestDirectory();
    mkdirSync(join(cwd, "migrations"));
    if (hasSchema) {
        mkdirSync(join(cwd, "src/db"), { recursive: true });
        writeFileSync(join(cwd, "src/db/schema.ts"), schema);
    }
    writeFileSync(
        join(cwd, "clock.ts"),
        `globalThis.Date = class extends Date {
            constructor() { super("2026-01-02T00:04:05.678Z"); }
        };`,
    );
    return cwd;
}

async function runScaffoldAsync(cwd: string, args: string[], fault?: string) {
    const preloads = ["--preload", join(cwd, "clock.ts")];
    if (fault) preloads.push("--preload", fault);
    const subprocess = Bun.spawn(
        [process.execPath, "--no-env-file", ...preloads, entry, ...args],
        {
            cwd,
            env: { TZ: "Pacific/Honolulu" },
            stdin: "ignore",
            stdout: "pipe",
            stderr: "pipe",
        },
    );
    const [exitCode, stdout, stderr] = await Promise.all([
        subprocess.exited,
        new Response(subprocess.stdout).text(),
        new Response(subprocess.stderr).text(),
    ]);
    return { exitCode, stdout, stderr };
}
