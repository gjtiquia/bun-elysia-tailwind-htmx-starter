import { S3Client } from "bun";
import { expect, onTestFinished, spyOn, test } from "bun:test";
import { createS3StorageService } from "./s3";
import { createFileResponseAsync } from "./file-response";
import { credentials } from "./tests/s3-credentials";

const storage = createS3StorageService({ ...credentials, prefix: "" });

test.each(["inline", "attachment"] as const)(
    "presigns a short-lived %s redirect without contacting S3",
    async (disposition) => {
        const { data: file, error } = storage.file("photo.jpg");
        if (error) throw error;
        const response = await createFileResponseAsync(file, {
            disposition,
            signedUrlExpiresInSeconds: 120,
        });
        expect(response.status).toBe(302);
        expect(response.headers.get("Cache-Control")).toBe("no-store");

        const url = new URL(response.headers.get("Location")!);
        expect(url.origin + url.pathname).toBe(
            "https://storage.invalid/photos/photo.jpg",
        );
        expect(url.searchParams.has("X-Amz-Signature")).toBe(true);
        expect(url.searchParams.get("response-content-type")).toBe(
            "image/jpeg",
        );
        expect(url.searchParams.get("X-Amz-Expires")).toBe("120");
        expect(url.searchParams.get("response-content-disposition")).toBe(
            `${disposition}; filename="photo.jpg"`,
        );
    },
);

test("rejects traversal before signing an S3 key", () => {
    const { data, error } = storage.file("../notes.txt");
    expect(data).toBeNull();
    expect(error?.message).toBe("Invalid storage key");
});

test("presigns a prefixed S3 key but uses the filename in the disposition", async () => {
    const storage = createS3StorageService({
        ...credentials,
        prefix: "backup/2026",
    });
    const { data: file, error } = storage.file("photo.jpg");
    if (error) throw error;

    const response = await createFileResponseAsync(file, {
        disposition: "attachment",
        signedUrlExpiresInSeconds: 60,
    });
    const url = new URL(response.headers.get("Location")!);
    expect(url.pathname).toBe("/photos/backup/2026/photo.jpg");
    expect(url.searchParams.get("response-content-disposition")).toBe(
        'attachment; filename="photo.jpg"',
    );
});

test("rejects prefixes with unsafe or empty path segments", () => {
    for (const prefix of [
        "/backup",
        "backup/",
        "backup//today",
        ".",
        "../backup",
        "backup/..",
        "backup/./today",
        "backup\\today",
        "back up",
        "backup%2Ftoday",
    ]) {
        expect(() =>
            createS3StorageService({ ...credentials, prefix }),
        ).toThrow("Invalid storage prefix");
    }
});

test("lists only direct safe filenames at the bucket root", async () => {
    const list = spyOn(S3Client.prototype, "list");
    onTestFinished(() => list.mockRestore());
    list.mockResolvedValue({
        contents: [{ key: "photo.jpg" }, { key: "backup/photo.jpg" }],
    });

    expect(await storage.listAsync()).toEqual({
        data: ["photo.jpg"],
        error: null,
    });
    expect(list).toHaveBeenCalledWith({ prefix: "", delimiter: "/" });
});
