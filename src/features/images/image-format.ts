import { tryCatchAsync } from "../../lib/try-catch";
import { findImageFormatForFilename } from "./supported-images";

export async function tryDetectImageExtensionAsync(file: File) {
    if (file.size === 0) {
        return null;
    }

    const { data: extension, error } = await tryCatchAsync(async () => {
        const image = new Bun.Image(file, { maxPixels: 24_000_000 });
        const { format } = await image.metadata();
        const expected = findImageFormatForFilename(file.name);
        if (!expected || expected.format !== format) {
            return null;
        }

        // Metadata alone also accepts truncated files. Decode before keeping the original bytes.
        await image.resize(1, 1).png().toBuffer();
        return expected.extension;
    });
    if (error) return null;

    return extension;
}
