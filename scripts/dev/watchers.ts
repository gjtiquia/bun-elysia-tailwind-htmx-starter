import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import concurrently from "concurrently";
import { tryCatchAsync } from "../../src/lib/try-catch";

export async function runWatchersAsync(
    isNetworkMode: boolean,
    serverEnv: Record<string, string> = {},
) {
    const devTempDir = join(import.meta.dir, "../../temp/dev");
    mkdirSync(devTempDir, { recursive: true });

    // Bun's --watch restarts the process with its original environment.
    const sessionDir = mkdtempSync(join(devTempDir, "session-"));
    try {
        const watchers = concurrently(
            [
                {
                    command: isNetworkMode
                        ? "bun run dev:server --network"
                        : "bun run dev:server",
                    env: {
                        DEV_PORT_FILE: join(sessionDir, "port"),
                        ...serverEnv,
                    },
                },
                "bun run dev:tailwind",
                "bun run dev:scripts",
            ],
            { killOthersOn: ["failure", "success"] },
        );
        const { error } = await tryCatchAsync(() => watchers.result);
        if (error) process.exitCode = 1;
    } finally {
        rmSync(sessionDir, { recursive: true, force: true });
    }
}
