import { expect, test } from "bun:test";
import { createS3Storage } from "./s3";
import { fileResponseAsync } from "./file-response";

const storage = createS3Storage({
    endpoint: "https://storage.invalid",
    region: "us-west-2",
    bucket: "photos",
    accessKeyId: "test-key",
    secretAccessKey: "fake-secret",
});

test.each(["inline", "attachment"] as const)(
    "presigns a short-lived %s redirect without contacting S3",
    async (disposition) => {
        const { data: file, error } = storage.file("photo.jpg");
        if (error) throw error;
        const response = await fileResponseAsync(file, {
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
