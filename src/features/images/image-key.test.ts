import { expect, test } from "bun:test";
import { createImageKey, isImageKey } from "./image-key";
import { imageFormats } from "./supported-images";

for (const { format, extension } of imageFormats) {
    test(`a key generated for ${format} can be served`, () => {
        const key = createImageKey(extension);
        expect(key.endsWith(`.${extension}`)).toBe(true);
        expect(isImageKey(key)).toBe(true);
    });
}

test("only canonical stored names are eligible for image delivery", () => {
    const id = crypto.randomUUID();
    expect(isImageKey(`${id}.jpg`)).toBe(true);
    for (const key of [
        "photo.png",
        `${id}.jpeg`,
        `${id}.PNG`,
        `${id}.html`,
        `${id}.html.png`,
        `../${id}.png`,
        `${id}.png\n`,
    ]) {
        expect(isImageKey(key)).toBe(false);
    }
});
