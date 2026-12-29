import { tryCatchAsync } from "../../../lib/try-catch";
import {
    findImageFormatForFilename,
    invalidImageMessage,
} from "../supported-images";

const maxEdgePx = 1920;
const quality = 0.85;

export async function processImageAsync(file: File) {
    const fileFormat = findImageFormatForFilename(file.name);
    if (!fileFormat) return { data: null, error: invalidImageMessage };

    const { data: image, error: decodeError } = await tryCatchAsync(
        async () => {
            // Re-encoding could turn a misnamed transparent PNG into a valid but opaque JPEG.
            const bytes = await file.slice(0, 12).arrayBuffer();
            const header = String.fromCharCode(...new Uint8Array(bytes));
            if (!fileFormat.matchesHeader(header)) return null;
            return decodeImageAsync(file);
        },
    );
    if (decodeError || !image) {
        return { data: null, error: invalidImageMessage };
    }

    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const original = { width, height, format: fileFormat.format };
    const longestEdgePx = Math.max(width, height);
    if (longestEdgePx <= maxEdgePx) {
        return {
            data: { original, preview: image, upload: file },
            error: null,
        };
    }

    const scale = maxEdgePx / longestEdgePx;
    const { data, error } = await tryCatchAsync(async () => {
        const canvas = new OffscreenCanvas(
            Math.max(1, Math.round(width * scale)),
            Math.max(1, Math.round(height * scale)),
        );
        const context = canvas.getContext("2d");
        if (!context) return null;

        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const type = `image/${fileFormat.format}`;
        const blob = await canvas.convertToBlob({ type, quality });

        // A browser without a WebP encoder can return PNG. Keep the extension consistent with the bytes.
        const name =
            blob.type === type
                ? file.name
                : file.name.replace(/\.[^.]+$/, ".png");
        const upload = new File([blob], name, { type: blob.type });
        const preview = await decodeImageAsync(upload);
        return { original, preview, upload };
    });
    if (error || !data) {
        return {
            data: null,
            error: "Could not resize this image. Try a smaller one.",
        };
    }

    return { data, error: null };
}

async function decodeImageAsync(file: File) {
    const image = new Image();
    const url = URL.createObjectURL(file);
    try {
        image.src = url;
        await image.decode();
    } finally {
        URL.revokeObjectURL(url);
    }
    return image;
}
