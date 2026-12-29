import { expect, test } from "@playwright/test";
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

    // The browser can preview a PNG named .jpg, but the server rejects the mismatch.
    const bytes = await readFile("tests/fixtures/pixel.png");
    await picker.setInputFiles({
        name: "wrong.jpg",
        mimeType: "image/jpeg",
        buffer: bytes,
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
