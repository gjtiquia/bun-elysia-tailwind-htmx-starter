import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabaseAsync } from "../../src/db";

// Build from the real schema once. Each test gets an independent file.
const template = buildTemplate();

export async function createTestDatabaseServiceAsync(directory: string) {
    const filename = createTestDatabaseFile(directory);
    const { data: db, error } = await openDatabaseAsync(filename);
    if (error) throw error;
    return db;
}

export function createTestDatabaseFile(directory: string) {
    const filename = join(directory, "test.sqlite");
    writeFileSync(filename, template);
    return filename;
}

function buildTemplate() {
    const directory = mkdtempSync(join(tmpdir(), "starter-tests-"));
    const filename = join(directory, "template.sqlite");
    try {
        const { stdout, stderr, exitCode } = Bun.spawnSync(
            ["bun", "run", "db:push"],
            {
                env: {
                    ...process.env,
                    DB_FILE_NAME: filename,
                    // Do not let dotenv redirect db:push to the development database.
                    DOTENV_CONFIG_OVERRIDE: "",
                },
            },
        );
        if (exitCode !== 0) {
            throw new Error(
                `db:push non-zero exit code ${exitCode}!\nstdout: \n${stdout} \nstderr: \n${stderr}`,
            );
        }

        return readFileSync(filename);
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
}
