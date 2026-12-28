// Client filenames may use aliases. Stored keys always use the canonical extension.
export const imageFormats = [
    { format: "png", extension: "png" },
    { format: "jpeg", extension: "jpg" },
    { format: "webp", extension: "webp" },
] as const;

export const imageFormatLabel = "PNG, JPEG or WebP";
export const invalidImageMessage = `Choose a valid ${imageFormatLabel}.`;

export function findImageFormatForFilename(filename: string) {
    const suffix = filename.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
    return imageFormats.find(
        ({ format, extension }) => suffix === extension || suffix === format,
    );
}
