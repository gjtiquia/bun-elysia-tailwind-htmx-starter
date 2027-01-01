import { S3Client } from "bun";
import { expect, onTestFinished, spyOn, test } from "bun:test";
import { createS3StorageService } from "../s3";
import { credentials } from "./s3-credentials";

const storage = createS3StorageService({ ...credentials, prefix: "" });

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

    const storage = createS3StorageService({
        ...credentials,
        prefix: "backup/2026",
    });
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
