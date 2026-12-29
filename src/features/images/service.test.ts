import { expect, onTestFinished, spyOn, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createTestDirectory } from "../../../tests/support/test-directory";
import { createTestDatabaseAsync } from "../../../tests/support/test-database";
import { logger } from "../../lib/logger";
import { createLocalStorage } from "../../lib/bun-storage/local";
import { listImagesAsync, uploadImageAsync } from "./service";

const file = new File(
    [await Bun.file("tests/fixtures/pixel.png").bytes()],
    "pixel.png",
);

test("invalid images fail before writing a file or metadata", async () => {
    const db = await setupAsync();
    const directory = createTestDirectory();
    const storage = createLocalStorage(directory);
    const invalid = new File(["broken"], "broken.png");

    const result = await uploadImageAsync(db, storage, invalid);
    expect(result).toEqual({ data: null, error: "invalid-image" });
    expect(readdirSync(directory)).toHaveLength(0);
    expect(await listImagesAsync(db)).toHaveLength(0);
});

test("a storage failure preserves the cause and skips the metadata insert", async () => {
    const db = await setupAsync();
    const cause = new Error("storage unavailable");
    const storage = {
        file() {
            return { data: null, error: cause };
        },
    };

    const { data, error } = await uploadImageAsync(db, storage, file);
    expect(data).toBeNull();
    expect(error).toBe(cause);
    expect(await listImagesAsync(db)).toHaveLength(0);
});

test("a failed write never deletes the destination", async () => {
    const db = await setupAsync();
    const destination = Bun.file(createTestDirectory());
    let wasDeleteCalled = false;
    destination.delete = async () => {
        wasDeleteCalled = true;
    };

    const storage = { file: () => ({ data: destination, error: null }) };
    const { data, error } = await uploadImageAsync(db, storage, file);
    expect(data).toBeNull();
    expect(error).toBeInstanceOf(Error);
    expect(wasDeleteCalled).toBe(false);
    expect(await listImagesAsync(db)).toHaveLength(0);
});

test("a failed metadata insert removes the new file, not earlier uploads", async () => {
    const db = await setupAsync();
    const directory = createTestDirectory();
    const storage = createLocalStorage(directory);

    const first = await uploadImageAsync(db, storage, file);
    if (first.error) throw first.error;
    const original = readdirSync(directory);
    expect(original).toEqual([first.data.filename]);

    await db.$client.execute("PRAGMA query_only = ON");
    const { data, error } = await uploadImageAsync(db, storage, file);
    expect(data).toBeNull();
    expect(error).toBeInstanceOf(Error);
    expect(readdirSync(directory)).toEqual(original);
    expect(await listImagesAsync(db)).toEqual([first.data]);
});

test("cleanup failure is logged without replacing the database failure", async () => {
    const db = await setupAsync();
    await db.$client.execute("PRAGMA query_only = ON");
    const destination = Bun.file(join(createTestDirectory(), "pixel.png"));
    const cleanupError = new Error("delete failed");
    destination.delete = () => {
        throw cleanupError;
    };

    const storage = { file: () => ({ data: destination, error: null }) };
    using log = spyOn(logger, "error").mockImplementation(() => {});
    const { error } = await uploadImageAsync(db, storage, file);
    expect(error).toMatchObject({ cause: { code: "SQLITE_READONLY" } });
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(
        "Failed to clean up uploaded file",
        cleanupError,
    );
});

async function setupAsync() {
    const db = await createTestDatabaseAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());
    return db;
}
