import { expect, test } from "bun:test";
import { tryDetectImageExtensionAsync } from "./image-format";

const png = await Bun.file("tests/fixtures/pixel.png").bytes();

test.each(["png", "webp", "jpeg"] as const)(
    "accepts a decoded %s regardless of browser MIME hints",
    async (format) => {
        const image = new Bun.Image(png);
        const bytes = await image[format]().toBuffer();
        const file = new File([new Uint8Array(bytes)], "example." + format);
        expect(await tryDetectImageExtensionAsync(file)).toBe(
            format === "jpeg" ? "jpg" : format,
        );
    },
);

test("JPEG filenames normalize to the same stored extension", async () => {
    const jpeg = await new Bun.Image(png).jpeg().toBuffer();
    for (const name of ["photo.JPG", "photo.jpeg"]) {
        const file = new File([new Uint8Array(jpeg)], name);
        expect(await tryDetectImageExtensionAsync(file)).toBe("jpg");
    }
});

test("rejects mismatched extensions, broken data and empty files", async () => {
    for (const file of [
        new File([png], "a.jpg"),
        new File([png], "png"),
        new File([png.subarray(0, 34)], "a.png"),
        new File(["<svg/>"], "a.png", { type: "image/png" }),
        new File([], "a.png"),
    ])
        expect(await tryDetectImageExtensionAsync(file)).toBeNull();
});
