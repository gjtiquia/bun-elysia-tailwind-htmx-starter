export async function imageExtensionAsync(file: File) {
    if (file.size === 0) {
        return null;
    }

    try {
        const image = new Bun.Image(file, { maxPixels: 24_000_000 });
        const { format } = await image.metadata();
        if (format !== "png" && format !== "jpeg" && format !== "webp") {
            return null;
        }

        const extension = format === "jpeg" ? "jpg" : format;
        const suffix = file.name.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
        const isJpegAlias = extension === "jpg" && suffix === "jpeg";
        if (suffix !== extension && !isJpegAlias) {
            return null;
        }

        // Metadata alone also accepts truncated files. Decode before keeping the original bytes.
        await image.resize(1, 1).png().toBuffer();
        return extension;
    } catch {
        return null;
    }
}
