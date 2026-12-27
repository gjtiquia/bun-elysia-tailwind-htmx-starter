import { onTestFinished } from "bun:test";
import router from "../../src/router";
import { createLocalStorage } from "../../src/lib/bun-storage/local";
import { createTestDatabaseAsync } from "./test-database";
import { createTestDirectory } from "./test-directory";

export async function createTestAppAsync(environment?: string) {
    const db = await createTestDatabaseAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());

    const storage = createLocalStorage(createTestDirectory());
    return { app: router(db, storage, environment), db, storage };
}
