import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createTestDirectory } from "./test-directory";

const root = join(import.meta.dir, "../..");
const databaseModule = JSON.stringify(join(root, "src/db/index.ts"));

export function createDatabaseProject(schema?: string) {
    const cwd = createTestDirectory();
    for (const name of ["package.json", "drizzle.config.ts", "node_modules"]) {
        symlinkSync(join(root, name), join(cwd, name));
    }

    if (schema) {
        const db = join(cwd, "src/db");
        mkdirSync(db, { recursive: true });
        symlinkSync(join(root, "src/lib"), join(cwd, "src/lib"));
        writeFileSync(join(db, "schema.ts"), schema);
    } else {
        symlinkSync(join(root, "src"), join(cwd, "src"));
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
            import { createDatabaseServiceAsync } from ${databaseModule};
            const { data, error } = await createDatabaseServiceAsync(${JSON.stringify(filename)});
            if (error) throw error;
            data.$client.close();
        `,
            ],
            env,
        );
    }

    return { cwd, run, start };
}
