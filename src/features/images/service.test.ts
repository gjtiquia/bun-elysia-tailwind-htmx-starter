import { expect, onTestFinished, test } from "bun:test";
import { readdirSync } from "node:fs";
import { createTestDirectory } from "../../../tests/support/test-directory";
import { createTestDatabaseAsync } from "../../../tests/support/test-database";
import { createLocalStorage } from "../../storage/local";
import { listImagesAsync, uploadImageAsync } from "./service";

test("a failed metadata insert removes the new file, not earlier uploads", async () => {
    const db = await createTestDatabaseAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());
    const directory = createTestDirectory();
    const storage = createLocalStorage(directory);
    const file = new File(
        [await Bun.file("tests/fixtures/pixel.png").bytes()],
        "pixel.png",
    );

    await uploadImageAsync(db, storage, file);
    const original = readdirSync(directory);
    expect(original).toHaveLength(1);

    await db.$client.execute("PRAGMA query_only = ON");
    await expect(uploadImageAsync(db, storage, file)).rejects.toThrow();
    expect(readdirSync(directory)).toEqual(original);
    expect(await listImagesAsync(db)).toHaveLength(1);
});
