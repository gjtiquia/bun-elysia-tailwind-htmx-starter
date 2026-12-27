import { copyFileSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { createTestDirectory } from "./test-directory";

// Exercise the package scripts in a clean working directory without inheriting
// a developer's database, local files, dotenv settings or cloud credentials.
export function createBackupProject() {
    const cwd = createTestDirectory();
    copyFileSync("package.json", join(cwd, "package.json"));
    symlinkSync(resolve("scripts"), join(cwd, "scripts"), "dir");
    const dbFilename = join(cwd, "example.sqlite");
    const backups = join(cwd, "data/backups");

    async function runAsync(
        args: string[],
        options: { env?: Record<string, string>; input?: string } = {},
    ) {
        const process = Bun.spawn(["bun", "run", ...args], {
            cwd,
            env: {
                PATH: Bun.env.PATH,
                DB_FILE_NAME: dbFilename,
                TMPDIR: cwd,
                ...options.env,
            },
            stdin: Buffer.from(options.input ?? "\n"),
            stdout: "pipe",
            stderr: "pipe",
        });

        const [stdout, stderr, code] = await Promise.all([
            new Response(process.stdout).text(),
            new Response(process.stderr).text(),
            process.exited,
        ]);
        return { stdout, stderr, code };
    }

    return { cwd, dbFilename, backups, runAsync };
}
