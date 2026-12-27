import { expect, test } from "bun:test";
import { join } from "node:path";
import { createTestDirectory } from "../../tests/support/test-directory";
import { createLocalStorage, deleteIfExistsAsync } from "./index";
import { fileResponseAsync } from "./file-response";

test("use native file operations for any file type, including extensionless keys", async () => {
    const storage = createLocalStorage(createTestDirectory());
    const notes = storage.file("notes.txt");
    await notes.write("hello");
    expect(await notes.text()).toBe("hello");

    const binary = storage.file("snapshot");
    const bytes = new Uint8Array([0, 255, 128]);
    await binary.write(bytes);
    expect(await binary.exists()).toBe(true);
    expect(await binary.bytes()).toEqual(bytes);
    await binary.delete();
    // BunFile can cache a previous exists() result. Open a fresh handle after deletion.
    expect(await storage.file("snapshot").exists()).toBe(false);
});

test.each([
    ["png", "image/png"],
    ["jpg", "image/jpeg"],
    ["webp", "image/webp"],
    ["pdf", "application/pdf"],
])("serves .%s bytes inline or as a download", async (extension, mime) => {
    const storage = createLocalStorage(createTestDirectory());
    const key = `example.${extension}`;
    const file = storage.file(key);
    const bytes = new Uint8Array([0, 255, 128]);
    await Bun.write(
        file,
        new File([bytes], "upload.txt", { type: "text/plain" }),
    );

    for (const disposition of ["inline", "attachment"] as const) {
        const response = await fileResponseAsync(file, {
            disposition,
            signedUrlExpiresInSeconds: 60,
        });
        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Type")).toBe(mime);
        expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
        expect(response.headers.get("Content-Disposition")).toBe(
            `${disposition}; filename="${key}"`,
        );
        expect(await response.bytes()).toEqual(bytes);
    }
});

test("returns 404 before writing and after deletion", async () => {
    const storage = createLocalStorage(createTestDirectory());
    const file = storage.file("report.pdf");
    const options = {
        disposition: "attachment",
        signedUrlExpiresInSeconds: 60,
    } as const;
    expect((await fileResponseAsync(file, options)).status).toBe(404);

    await file.write("report");
    expect(await deleteIfExistsAsync(file)).toBeNull();
    expect(
        (await fileResponseAsync(storage.file("report.pdf"), options)).status,
    ).toBe(404);
    expect(await deleteIfExistsAsync(file)).toBeNull();
});

test("rejects traversal before opening a file outside the storage directory", async () => {
    const directory = createTestDirectory();
    const outside = createLocalStorage(directory).file("notes.txt");
    const storage = createLocalStorage(join(directory, "data"));
    await outside.write("untouched");

    for (const key of [
        "../notes.txt",
        "..\\notes.txt",
        "/notes.txt",
        "..",
        "",
    ]) {
        expect(() => storage.file(key)).toThrow("Invalid storage key");
    }
    expect(await outside.text()).toBe("untouched");
});
