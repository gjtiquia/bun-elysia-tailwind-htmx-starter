import { expect, spyOn, test } from "bun:test";
import { imagesTable } from "../../src/db/schema";
import { logger } from "../../src/lib/logger";
import { createTestAppAsync } from "../support/test-app";

test("the image API lists existing metadata without reading stored files", async () => {
    const { app, services } = await createTestAppAsync();
    const lastModifiedAt = new Date("2025-01-02T03:04:05Z");
    await services.db.insert(imagesTable).values({
        filename: "existing.png",
        originalFilename: "photo.png",
        createdAt: new Date(0),
        lastModifiedAt,
    });

    const response = await app.handle(
        new Request("http://localhost/api/images/"),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([
        {
            filename: "existing.png",
            lastModifiedAt: lastModifiedAt.toISOString(),
        },
    ]);
});

// Fixed keys catch changes that break old uploads even when today's writer and reader agree.
test.each([
    ["png", "23eb240e-e920-4b58-86bf-30854527d118.png"],
    ["jpeg", "84e224ce-ee72-465e-8ad2-09a50df1bd5a.jpg"],
    ["webp", "e442c8b9-a9fe-4604-a035-1ebf08736de8.webp"],
] as const)(
    "existing %s uploads still display and download",
    async (format, filename) => {
        const { app, services } = await createTestAppAsync();
        const { db, storage } = services;
        const image = new Bun.Image(
            await Bun.file("tests/fixtures/pixel.png").bytes(),
        );
        const bytes = await image[format]().toBuffer();
        const { data: file, error } = storage.file(filename);
        if (error) throw error;
        await file.write(bytes);
        await db.insert(imagesTable).values({
            id: 1,
            filename,
            originalFilename: `photo.${format}`,
            createdAt: new Date(0),
            lastModifiedAt: new Date(0),
        });

        for (const [path, disposition] of [
            ["/api/images/1", "inline"],
            ["/api/images/1/download", "attachment"],
        ]) {
            const response = await app.handle(
                new Request("http://localhost" + path),
            );
            expect(response.status).toBe(200);
            expect(response.headers.get("Content-Type")).toBe(
                `image/${format}`,
            );
            expect(response.headers.get("Content-Disposition")).toContain(
                disposition,
            );
            expect(await response.bytes()).toEqual(new Uint8Array(bytes));
        }
    },
);

test("unknown and malformed image IDs return 404 for display and download", async () => {
    const { app } = await createTestAppAsync();
    for (const path of [
        "/api/images/1",
        "/api/images/1/download",
        "/api/images/not-an-id",
        "/api/images/0/download",
    ]) {
        const response = await app.handle(
            new Request("http://localhost" + path),
        );
        expect(response.status).toBe(404);
    }
});

test("image IDs must be decimal digits, even when other formats would convert to an existing ID", async () => {
    const { app, services } = await createTestAppAsync();
    const { db, storage } = services;
    const filename = `${crypto.randomUUID()}.png`;
    const { data: file, error } = storage.file(filename);
    if (error) throw error;
    await file.write(Bun.file("tests/fixtures/pixel.png"));
    await db.insert(imagesTable).values({
        id: 1,
        filename,
        originalFilename: "pixel.png",
        createdAt: new Date(0),
        lastModifiedAt: new Date(0),
    });

    for (const id of ["1e0", "1.0", "0x1"]) {
        const response = await app.handle(
            new Request(`http://localhost/api/images/${id}`),
        );
        expect(response.status).toBe(404);
    }
});

test("a storage failure is logged without exposing it to the browser", async () => {
    const error = new Error("storage unavailable");
    const { app, services } = await createTestAppAsync({
        storage: { file: () => ({ data: null, error }) },
    });
    await services.db.insert(imagesTable).values({
        id: 1,
        filename: `${crypto.randomUUID()}.png`,
        originalFilename: "pixel.png",
        createdAt: new Date(0),
        lastModifiedAt: new Date(0),
    });

    using log = spyOn(logger, "error").mockImplementation(() => {});
    const response = await app.handle(
        new Request("http://localhost/api/images/1"),
    );
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain(error.message);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("Failed to open image", error);
});

test("image routes never serve unrelated storage keys", async () => {
    const { app, services } = await createTestAppAsync();
    const { db, storage } = services;
    const filename = `${crypto.randomUUID()}.html`;
    const { data: file, error } = storage.file(filename);
    if (error) throw error;
    await file.write("<h1>Not an image</h1>");
    await db.insert(imagesTable).values({
        filename,
        originalFilename: filename,
        createdAt: new Date(0),
        lastModifiedAt: new Date(0),
    });

    const response = await app.handle(
        new Request("http://localhost/api/images/1"),
    );
    expect(response.status).toBe(404);
});

test("an upload returns only the new item; rejected files return only a retry form", async () => {
    const { app, services } = await createTestAppAsync();
    const bytes = await Bun.file("tests/fixtures/pixel.png").bytes();

    async function uploadAsync(filename: string, expectedStatus: number) {
        const body = new FormData();
        body.set("image", new File([bytes], filename, { type: "image/png" }));
        const response = await app.handle(
            new Request("http://localhost/fragments/images/upload", {
                method: "POST",
                body,
            }),
        );
        expect(response.status).toBe(expectedStatus);
        expect(response.headers.get("content-type")).toContain("text/html");
        return response.text();
    }

    const first = await uploadAsync("first.png", 200);
    expect(first).toContain("first.png");

    using log = spyOn(logger, "error").mockImplementation(() => {});
    const rejected = await uploadAsync("wrong.jpg", 422);
    expect(log).not.toHaveBeenCalled();
    expect(rejected).toContain('type="file"');
    expect(rejected).not.toContain("first.png");
    expect(await services.db.$count(imagesTable)).toBe(1);

    const accepted = await uploadAsync("second.png", 200);
    expect(accepted).toContain("second.png");
    expect(accepted).not.toContain("first.png");
    expect(await services.db.$count(imagesTable)).toBe(2);
});

test("malformed multipart data returns a 400 retry form", async () => {
    const { app } = await createTestAppAsync();
    const response = await app.handle(
        new Request("http://localhost/fragments/images/upload", {
            method: "POST",
            headers: {
                "Content-Type": "multipart/form-data; boundary=missing",
            },
            body: "broken",
        }),
    );
    expect(response.status).toBe(400);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain('type="file"');
});

test("a failed metadata insert returns a 500 retry form", async () => {
    const { app, services } = await createTestAppAsync();
    await services.db.$client.execute("PRAGMA query_only = ON");
    const body = new FormData();
    body.set("image", Bun.file("tests/fixtures/pixel.png"), "private-name.png");

    using log = spyOn(logger, "error").mockImplementation(() => {});
    const response = await app.handle(
        new Request("http://localhost/fragments/images/upload", {
            method: "POST",
            body,
        }),
    );
    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toContain("text/html");
    const html = await response.text();
    expect(html).toContain('type="file"');
    expect(html).not.toContain("private-name.png");
    expect(html).not.toContain("insert into");
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(
        "Image upload failed",
        expect.objectContaining({
            cause: expect.objectContaining({ code: "SQLITE_READONLY" }),
        }),
    );
});

test("a text field instead of a file returns a retry form without the gallery", async () => {
    const { app, services } = await createTestAppAsync();
    const body = new FormData();
    body.set("image", "not a file");
    const response = await app.handle(
        new Request("http://localhost/fragments/images/upload", {
            method: "POST",
            body,
        }),
    );
    expect(response.status).toBe(422);
    expect(response.headers.get("content-type")).toContain("text/html");
    const html = await response.text();
    expect(html).toContain('role="alert"');
    expect(html).toContain('type="file"');
    expect(html).not.toContain('id="gallery"');
    expect(await services.db.select().from(imagesTable)).toHaveLength(0);
});
