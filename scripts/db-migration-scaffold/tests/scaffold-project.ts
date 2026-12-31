import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createTestDirectory } from "../../../tests/support/test-directory";

const entry = join(import.meta.dir, "../index.ts");
export const timestamp = "20260102000405";
export const schema = Buffer.from(
    'throw new Error("Do not import schema");\r\n\0',
);

export function createProject({ hasSchema = true } = {}) {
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

export async function runScaffoldAsync(
    cwd: string,
    args: string[],
    fault?: string,
) {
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
