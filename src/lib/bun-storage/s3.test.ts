import { S3Client } from "bun";
import { expect, onTestFinished, spyOn, test } from "bun:test";
import { createS3Storage } from "./s3";
import { createFileResponseAsync } from "./file-response";

const credentials = {
    endpoint: "https://storage.invalid",
    region: "us-west-2",
    bucket: "photos",
    accessKeyId: "test-key",
    secretAccessKey: "fake-secret",
};
const storage = createS3Storage({ ...credentials, prefix: "" });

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
    const storage = createS3Storage({ ...credentials, prefix: "backup/2026" });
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
        expect(() => createS3Storage({ ...credentials, prefix })).toThrow(
            "Invalid storage prefix",
        );
    }
});

test("lists direct safe filenames across pages, including a directory-only page", async () => {
    const list = spyOn(S3Client.prototype, "list");
    onTestFinished(() => list.mockRestore());
    list.mockResolvedValueOnce({
        contents: [
            { key: "backup/2026/notes.txt" },
            { key: "backup/2026/" },
            { key: "backup/2026/deep/notes.txt" },
            { key: "backup/2026/unsafe name.txt" },
            { key: "backup/2026-other/notes.txt" },
            { key: "wrong/root.txt" },
        ],
        isTruncated: true,
        nextContinuationToken: "opaque+/=",
    })
        .mockResolvedValueOnce({
            commonPrefixes: [{ prefix: "backup/2026/test/" }],
            isTruncated: true,
            continuationToken: "opaque+/=",
            nextContinuationToken: "another",
        })
        .mockResolvedValueOnce({
            contents: [{ key: "backup/2026/snapshot" }],
            isTruncated: false,
        });

    const storage = createS3Storage({ ...credentials, prefix: "backup/2026" });
    expect(await storage.listAsync()).toEqual({
        data: ["notes.txt", "snapshot"],
        error: null,
    });
    expect(list.mock.calls.map(([options]) => options)).toEqual([
        { prefix: "backup/2026/", delimiter: "/" },
        {
            prefix: "backup/2026/",
            delimiter: "/",
            continuationToken: "opaque+/=",
        },
        {
            prefix: "backup/2026/",
            delimiter: "/",
            continuationToken: "another",
        },
    ]);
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

test("returns a listing error instead of partial results", async () => {
    const list = spyOn(S3Client.prototype, "list");
    onTestFinished(() => list.mockRestore());
    const error = new Error("list failed");
    list.mockResolvedValueOnce({
        contents: [{ key: "photo.jpg" }],
        isTruncated: true,
        nextContinuationToken: "next",
    }).mockRejectedValueOnce(error);

    expect(await storage.listAsync()).toEqual({ data: null, error });
});

test.each([undefined, "next"])(
    "returns an error if the next page token is missing or repeated (%s)",
    async (nextContinuationToken) => {
        const list = spyOn(S3Client.prototype, "list");
        onTestFinished(() => list.mockRestore());
        list.mockResolvedValueOnce({
            isTruncated: true,
            nextContinuationToken: "next",
        })
            .mockResolvedValueOnce({
                isTruncated: true,
                nextContinuationToken,
            })
            .mockResolvedValue({ isTruncated: false });

        const { data, error } = await storage.listAsync();
        expect(data).toBeNull();
        expect(error?.message).toBe("Invalid S3 continuation token");
    },
);
