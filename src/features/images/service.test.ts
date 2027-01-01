import { expect, onTestFinished, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createTestDirectory } from "../../../tests/support/test-directory";
import { createTestDatabaseServiceAsync } from "../../../tests/support/test-database";
import { createLocalStorageService } from "../../lib/bun-storage/local";
import { listImagesAsync, uploadImageAsync } from "./service";

test("an upload saves the image bytes and lists the original filename", async () => {
    const db = await createTestDatabaseServiceAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());
    const directory = createTestDirectory();
    const storage = createLocalStorageService(directory);
    const bytes = await Bun.file("tests/fixtures/pixel.png").bytes();
    const file = new File([bytes], "photo.png");

    const { data: image, error } = await uploadImageAsync(db, storage, file);
    if (error) throw error;

    const savedBytes = await Bun.file(join(directory, image.filename)).bytes();
    expect(savedBytes).toEqual(bytes);
    expect(image.originalFilename).toBe("photo.png");
    expect(await listImagesAsync(db)).toEqual([image]);
});

test("invalid images fail before writing a file or metadata", async () => {
    const db = await createTestDatabaseServiceAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());
    const directory = createTestDirectory();
    const storage = createLocalStorageService(directory);
    const invalid = new File(["broken"], "broken.png");

    const result = await uploadImageAsync(db, storage, invalid);
    expect(result).toEqual({ data: null, error: "invalid-image" });
    expect(readdirSync(directory)).toHaveLength(0);
    expect(await listImagesAsync(db)).toHaveLength(0);
});
