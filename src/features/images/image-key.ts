import { imageFormats } from "./supported-images";

type ImageExtension = (typeof imageFormats)[number]["extension"];

export function createImageKey(extension: ImageExtension) {
    return `${crypto.randomUUID()}.${extension}`;
}

export function isImageKey(key: string) {
    const match = key.match(
        /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.([a-z0-9]+)$/,
    );
    if (!match) return false;

    return imageFormats.some(({ extension }) => extension === match[1]);
}
