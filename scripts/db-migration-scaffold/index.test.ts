import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
    createProject,
    runScaffoldAsync,
    schema,
    timestamp,
} from "./tests/scaffold-project";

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

test("reports a missing schema without leaving output", async () => {
    const cwd = createProject({ hasSchema: false });

    const result = await runScaffoldAsync(cwd, ["counter-integer"]);

    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("src/db/schema.ts");
    expect(readdirSync(join(cwd, "migrations"))).toEqual([]);
});
