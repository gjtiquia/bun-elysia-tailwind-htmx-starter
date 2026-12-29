import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("the preview follows selection, replacement and clearing", async ({
    page,
}) => {
    await page.goto("/images");
    const picker = page.getByLabel(/PNG, JPEG/);
    const upload = page.getByRole("button", { name: "Upload" });
    const heading = page.getByRole("heading", { name: "Preview" });
    const preview = page.getByRole("img", { name: "Selected image preview" });
    await expect(upload).toBeHidden();
    await expect(heading).toBeHidden();

    // Valid bytes alone aren't enough: reject unsupported filename extensions before upload.
    await picker.setInputFiles({
        name: "photo.gif",
        mimeType: "image/png",
        buffer: await readFile("tests/fixtures/pixel.png"),
    });
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(upload).toBeHidden();

    await picker.setInputFiles("tests/fixtures/pixel.png");
    await expect(preview).toBeVisible();
    await picker.setInputFiles({
        name: "broken.png",
        mimeType: "image/png",
        buffer: Buffer.from("not an image"),
    });
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByRole("alert")).toHaveText(/\S/);
    await expect(upload).toBeHidden();

    await picker.setInputFiles("tests/fixtures/pixel.png");
    await expect(preview).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(upload).toBeVisible();
    await expect(page.getByRole("alert")).toBeHidden();
    await expect(preview).toHaveJSProperty("naturalWidth", 1);

    await picker.setInputFiles("tests/fixtures/wide.png");
    await expect(preview).toHaveJSProperty("naturalWidth", 2);
    await picker.setInputFiles([]);
    await expect(preview).toBeHidden();
    await expect(upload).toBeHidden();
});

async function createWidePngAsync(page: Page) {
    const dataUrl = await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.width = 4096;
        canvas.height = 1024;
        const context = canvas.getContext("2d")!;
        context.fillStyle = "red";
        context.fillRect(0, 0, 2048, 1024);
        return canvas.toDataURL();
    });
    return {
        name: "wide.png",
        mimeType: "image/png",
        buffer: Buffer.from(dataUrl.split(",")[1]!, "base64"),
    };
}

test("an interrupted upload retries with the resized preview, including transparency", async ({
    page,
}) => {
    await page.goto("/images");
    const picker = page.getByLabel(/PNG, JPEG/);
    const upload = page.getByRole("button", { name: "Upload" });
    const preview = page.getByRole("img", { name: "Selected image preview" });
    await picker.setInputFiles(await createWidePngAsync(page));
    await expect(preview).toBeVisible();
    const [width, height] = await preview.evaluate(
        (image: HTMLImageElement) =>
            [image.naturalWidth, image.naturalHeight] as const,
    );
    expect(width).toBeLessThan(4096);
    expect(width).toBeGreaterThan(0);
    expect(height).toBe(Math.round(width / 4));
    await expect(page.getByText(/Original: 4096 × 1024/)).toBeVisible();
    await expect(
        page.getByText(`Processed: ${width} × ${height}`),
    ).toBeVisible();

    const preparedBytes = await picker.evaluate(
        async (input: HTMLInputElement) => {
            const file = new FormData(input.form!).get("image") as File;
            return Array.from(new Uint8Array(await file.arrayBuffer()));
        },
    );

    const pixels = await preview.evaluate((image: HTMLImageElement) => {
        const context = document.createElement("canvas").getContext("2d")!;
        context.imageSmoothingEnabled = false;
        context.drawImage(image, 0, 0, 2, 1);
        return Array.from(context.getImageData(0, 0, 2, 1).data);
    });
    expect(pixels).toEqual([255, 0, 0, 255, 0, 0, 0, 0]);

    await page.route("**/fragments/images/upload", (route) => route.abort(), {
        times: 1,
    });
    await upload.click();
    await expect(page.getByRole("alert")).toContainText(/confirm/i);
    await expect(page.getByText("Uploading…")).toBeHidden();
    await expect(upload).toBeEnabled();

    const items = page.getByRole("listitem");
    const initialCount = await items.count();
    await upload.click();
    await expect(items).toHaveCount(initialCount + 1);
    const saved = items.first().getByRole("img");
    await saved.scrollIntoViewIfNeeded();
    await expect(saved).toHaveJSProperty("naturalWidth", width);
    await expect(saved).toHaveJSProperty("naturalHeight", height);

    const download = page.waitForEvent("download");
    await items.first().getByRole("link", { name: "Download" }).click();
    const downloaded = await download;
    const savedBytes = await readFile(await downloaded.path());
    expect(savedBytes).toEqual(Buffer.from(preparedBytes));
});

test("processing blocks submission and a failed resize never sends the original", async ({
    page,
}) => {
    await page.goto("/images");
    const picker = page.getByLabel(/PNG, JPEG/);
    const upload = page.getByRole("button", { name: "Upload" });
    const processing = page.getByText("Processing image…");
    const resize = await page.evaluateHandle(() => {
        const started = Promise.withResolvers<void>();
        const pending = Promise.withResolvers<Blob>();
        const encode = OffscreenCanvas.prototype.convertToBlob;
        OffscreenCanvas.prototype.convertToBlob = () => {
            started.resolve();
            OffscreenCanvas.prototype.convertToBlob = encode;
            return pending.promise;
        };
        return {
            started: started.promise,
            fail: () => pending.reject(new Error("Encoder failed")),
        };
    });

    const large = await createWidePngAsync(page);
    await picker.setInputFiles({
        ...large,
        name: "wrong.jpg",
        mimeType: "image/jpeg",
    });
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(upload).toBeHidden();

    await picker.setInputFiles("tests/fixtures/pixel.png");
    await expect(upload).toBeVisible();
    await picker.setInputFiles(large);
    await resize.evaluate(({ started }) => started);
    await expect(processing).toBeVisible();
    await expect(upload).toBeHidden();
    const canSubmitImage = await picker.evaluate((input: HTMLInputElement) => {
        input.form!.requestSubmit();
        return new FormData(input.form!).has("image");
    });
    expect(canSubmitImage).toBe(false);

    await resize.evaluate(({ fail }) => fail());
    await expect(processing).toBeHidden();
    await expect(page.getByRole("alert")).toContainText(/resize/i);
    await expect(upload).toBeHidden();
    await expect(picker).toHaveValue("");

    await picker.setInputFiles(large);
    await expect(upload).toBeEnabled();
    await expect(page.getByRole("alert")).toBeHidden();
});

async function holdNextDecodeAsync(page: Page) {
    const gate = await page.evaluateHandle(() => {
        const started = Promise.withResolvers<void>();
        const pending = Promise.withResolvers<void>();
        const decode = HTMLImageElement.prototype.decode;
        HTMLImageElement.prototype.decode = async function () {
            HTMLImageElement.prototype.decode = decode;
            await decode.call(this);
            started.resolve();
            await pending.promise;
        };
        return { started: started.promise, resume: pending.resolve };
    });
    return gate;
}

test("reselecting the same path during decoding still produces a preview", async ({
    page,
}) => {
    await page.goto("/images");
    const picker = page.getByLabel(/PNG, JPEG/);
    const decode = await holdNextDecodeAsync(page);

    await picker.setInputFiles("tests/fixtures/wide.png");
    await decode.evaluate(({ started }) => started);
    await picker.setInputFiles("tests/fixtures/wide.png");
    await decode.evaluate(({ resume }) => resume());
    await expect(
        page.getByRole("img", { name: "Selected image preview" }),
    ).toHaveJSProperty("naturalWidth", 2);
});

test("a late result cannot replace the current preview or upload", async ({
    page,
}) => {
    await page.goto("/images");
    const picker = page.getByLabel(/PNG, JPEG/);
    const preview = page.getByRole("img", { name: "Selected image preview" });
    const decode = await holdNextDecodeAsync(page);
    await picker.setInputFiles("tests/fixtures/wide.png");
    await decode.evaluate(({ started }) => started);

    await picker.setInputFiles("tests/fixtures/pixel.png");
    await expect(preview).toHaveJSProperty("naturalWidth", 1);
    await decode.evaluate(({ resume }) => resume());
    await expect(preview).toHaveJSProperty("naturalWidth", 1);
    const filename = await picker.evaluate((input: HTMLInputElement) => {
        const file = new FormData(input.form!).get("image") as File;
        return file.name;
    });
    expect(filename).toBe("pixel.png");
});

test("a missing HTMX script blocks upload and reload restores it", async ({
    page,
}) => {
    await page.route(
        /\/public\/htmx\.min\.js(?:\?|$)/,
        (route) => route.abort(),
        {
            times: 1,
        },
    );
    await page.goto("/images");

    const picker = page.getByLabel(/PNG, JPEG/);
    const upload = page.getByRole("button", { name: "Upload" });
    const alert = page.getByRole("alert");
    await expect(alert).toHaveText(/reload/i);
    await expect(picker).toBeDisabled();
    await expect(upload).toBeHidden();
    const blocked = await picker.evaluate((input) => {
        const form = input.closest("form")!;
        let prevented = false;
        form.addEventListener("submit", (event) => {
            prevented = event.defaultPrevented;
        });
        form.requestSubmit();
        return prevented;
    });
    expect(blocked).toBe(true);

    await page.reload();
    await expect(alert).toBeHidden();
    await picker.setInputFiles("tests/fixtures/pixel.png");
    await expect(upload).toBeEnabled();
});

test("retrying an upload prepends one image without replacing earlier items", async ({
    page,
}) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto("/");
    await page.getByRole("link", { name: "Images" }).click();
    await expect(page).toHaveURL("/images");

    const picker = page.getByLabel(/PNG, JPEG/);
    const upload = page.getByRole("button", { name: "Upload" });
    const preview = page.getByRole("img", { name: "Selected image preview" });
    const items = page.getByRole("listitem");
    const initialImageCount = await items.count();

    await picker.setInputFiles("tests/fixtures/wide.png");
    await upload.click();
    await expect(items).toHaveCount(initialImageCount + 1);
    await expect(items.first()).toContainText("wide.png");
    // Keep the actual node: a locator would also match a newly rendered copy.
    const original = await items.first().evaluateHandle((item) => item);

    // Bypass the browser check. The server must still reject mismatched bytes and return a working form.
    const bytes = await readFile("tests/fixtures/pixel.png");
    await picker.setInputFiles("tests/fixtures/pixel.png");
    await picker.evaluate((input: HTMLInputElement) => {
        input.form!.addEventListener(
            "formdata",
            ({ formData }) => {
                formData.set(
                    "image",
                    formData.get("image") as File,
                    "wrong.jpg",
                );
            },
            { once: true },
        );
    });
    const rejected = page.waitForResponse("**/fragments/images/upload");
    await upload.click();
    expect((await rejected).status()).toBe(422);
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByRole("alert")).toHaveText(/\S/);
    await expect(upload).toBeHidden();
    await expect(items).toHaveCount(initialImageCount + 1);
    expect(await original.evaluate((item) => item.isConnected)).toBe(true);

    const image = { name: "holiday & <friends>.png", mimeType: "image/png" };
    await picker.setInputFiles({ ...image, buffer: bytes });
    await expect(preview).toBeVisible();
    const uploadResponse = Promise.withResolvers<void>();
    let uploadRequests = 0;
    await page.route("**/fragments/images/upload", async (route) => {
        uploadRequests++;
        await uploadResponse.promise;
        await route.continue();
    });

    try {
        await upload.dblclick();
        await expect(picker).toBeDisabled();
        await expect(upload).toBeDisabled();
        await expect(page.getByText("Uploading…")).toBeVisible();
    } finally {
        uploadResponse.resolve();
    }

    await expect(items).toHaveCount(initialImageCount + 2);
    expect(uploadRequests).toBe(1);
    await expect(picker).toBeEnabled();
    await expect(picker).toHaveValue("");
    await expect(preview).toBeHidden();
    await expect(upload).toBeHidden();
    await expect(page.getByRole("alert")).toBeHidden();
    const uploadedMetadata = await items.first().innerText();
    await expect(items.first()).toContainText(image.name);
    await expect(items.first().getByRole("img")).toHaveJSProperty(
        "naturalWidth",
        1,
    );
    expect(await original.evaluate((item) => item.isConnected)).toBe(true);

    await page.reload();
    await expect(items).toHaveCount(initialImageCount + 2);
    expect(await items.first().innerText()).toBe(uploadedMetadata);
    await expect(items.nth(1)).toContainText("wide.png");

    const download = page.waitForEvent("download");
    await items.first().getByRole("link", { name: "Download" }).click();
    const downloaded = await download;
    expect(uploadedMetadata).toContain(downloaded.suggestedFilename());
    expect(await readFile(await downloaded.path())).toEqual(bytes);

    if (process.env.BROWSER_TEST_S3 === "1") {
        expect(new URL(downloaded.url()).origin).not.toBe(
            new URL(page.url()).origin,
        );
    }
});
