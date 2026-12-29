// Client filenames may use aliases. Stored keys always use the canonical extension.
export const imageFormats = [
    {
        format: "png",
        extension: "png",
        matchesHeader: (header: string) =>
            header.startsWith("\x89PNG\r\n\x1a\n"),
    },
    {
        format: "jpeg",
        extension: "jpg",
        matchesHeader: (header: string) => header.startsWith("\xff\xd8\xff"),
    },
    {
        format: "webp",
        extension: "webp",
        matchesHeader: (header: string) =>
            header.startsWith("RIFF") && header.slice(8, 12) === "WEBP",
    },
] as const;

export const imageFormatLabel = "PNG, JPEG or WebP";
export const invalidImageMessage = `Choose a valid ${imageFormatLabel}.`;

export function findImageFormatForFilename(filename: string) {
    const suffix = filename.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
    return imageFormats.find(
        ({ format, extension }) => suffix === extension || suffix === format,
    );
}
