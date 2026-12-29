import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import concurrently from "concurrently";
import { tryCatchAsync } from "../../src/lib/try-catch";

export async function runWatchersAsync(
    network: boolean,
    serverEnv: Record<string, string> = {},
) {
    const devTemp = join(import.meta.dir, "../../temp/dev");
    mkdirSync(devTemp, { recursive: true });

    // Bun's --watch restarts the process with its original environment.
    const directory = mkdtempSync(join(devTemp, "session-"));
    try {
        const watchers = concurrently(
            [
                {
                    command: network
                        ? "bun run dev:server --network"
                        : "bun run dev:server",
                    env: {
                        DEV_PORT_FILE: join(directory, "port"),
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
        rmSync(directory, { recursive: true, force: true });
    }
}
