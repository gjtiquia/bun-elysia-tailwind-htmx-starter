import { expect, onTestFinished, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLocalStorageService, deleteIfExistsAsync } from "./index";
import { createFileResponseAsync } from "./file-response";

test("use native file operations for any file type, including extensionless keys", async () => {
    const storage = createLocalStorageService(createTestDirectory());
    const { data: notes, error: notesError } = storage.file("notes.txt");
    if (notesError) throw notesError;
    await notes.write("hello");
    expect(await notes.text()).toBe("hello");

    const { data: binary, error: binaryError } = storage.file("snapshot");
    if (binaryError) throw binaryError;
    const bytes = new Uint8Array([0, 255, 128]);
    await binary.write(bytes);
    expect(await binary.exists()).toBe(true);
    expect(await binary.bytes()).toEqual(bytes);
    await binary.delete();
    // BunFile can cache a previous exists() result. Open a fresh handle after deletion.
    const { data: fresh, error } = storage.file("snapshot");
    if (error) throw error;
    expect(await fresh.exists()).toBe(false);
});

test.each([
    ["png", "image/png"],
    ["jpg", "image/jpeg"],
    ["webp", "image/webp"],
    ["pdf", "application/pdf"],
])("serves .%s bytes inline or as a download", async (extension, mime) => {
    const storage = createLocalStorageService(createTestDirectory());
    const key = `example.${extension}`;
    const { data: file, error } = storage.file(key);
    if (error) throw error;
    const bytes = new Uint8Array([0, 255, 128]);
    await Bun.write(
        file,
        new File([bytes], "upload.txt", { type: "text/plain" }),
    );

    for (const disposition of ["inline", "attachment"] as const) {
        const response = await createFileResponseAsync(file, {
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
    const storage = createLocalStorageService(createTestDirectory());
    const { data: file, error } = storage.file("report.pdf");
    if (error) throw error;
    const options = {
        disposition: "attachment",
        signedUrlExpiresInSeconds: 60,
    } as const;
    expect((await createFileResponseAsync(file, options)).status).toBe(404);

    await file.write("report");
    expect(await deleteIfExistsAsync(file)).toBeNull();
    const { data: fresh, error: openError } = storage.file("report.pdf");
    if (openError) throw openError;
    expect((await createFileResponseAsync(fresh, options)).status).toBe(404);
    expect(await deleteIfExistsAsync(file)).toBeNull();
});

test("rejects traversal before opening a file outside the storage directory", async () => {
    const directory = createTestDirectory();
    const outside = Bun.file(join(directory, "notes.txt"));
    const storage = createLocalStorageService(join(directory, "data"));
    await outside.write("untouched");

    for (const key of [
        "../notes.txt",
        "..\\notes.txt",
        "/notes.txt",
        "..",
        "",
    ]) {
        const { data, error } = storage.file(key);
        expect(data).toBeNull();
        expect(error?.message).toBe("Invalid storage key");
    }
    expect(await outside.text()).toBe("untouched");
});

test("lists only direct regular files with safe keys", async () => {
    const directory = createTestDirectory();
    const storage = createLocalStorageService(directory);
    mkdirSync(join(directory, "nested"));
    await Bun.write(join(directory, "nested", "deep.txt"), "");
    await Bun.write(join(directory, "notes.txt"), "");
    await Bun.write(join(directory, "snapshot"), "");
    await Bun.write(join(directory, "unsafe name.txt"), "");
    await Bun.write(join(directory, ".hidden"), "");
    symlinkSync("notes.txt", join(directory, "link.txt"));

    const { data, error } = await storage.listAsync();
    expect(error).toBeNull();
    expect(data?.sort()).toEqual(["notes.txt", "snapshot"]);
});

test("lists a missing directory as empty but returns other errors", async () => {
    const directory = createTestDirectory();
    const missing = join(directory, "missing");
    expect(await createLocalStorageService(missing).listAsync()).toEqual({
        data: [],
        error: null,
    });
    expect(await Bun.file(missing).exists()).toBe(false);

    const file = join(directory, "file");
    await Bun.write(file, "");
    const { data, error } = await createLocalStorageService(file).listAsync();
    expect(data).toBeNull();
    expect(error).toBeInstanceOf(Error);
    expect(error).toHaveProperty("code", "ENOTDIR");
});

function createTestDirectory() {
    const path = mkdtempSync(join(tmpdir(), "bun-storage-"));
    onTestFinished(() => rmSync(path, { recursive: true, force: true }));
    return path;
}
