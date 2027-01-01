import type { Services } from "../../../router";
import { logger } from "../../../lib/logger";
import { createFileResponseAsync } from "../../../lib/bun-storage/file-response";
import { findImageKeyAsync } from "../../../features/images/service";

// The browser follows the redirect immediately, so the signed link only needs to last a minute.
const signedUrlExpiresInSeconds = 60;

export async function GET(
    services: Services,
    inputs: { id: string; disposition: "inline" | "attachment" },
) {
    const { id, disposition } = inputs;
    const imageId = Number(id);
    const isValidId =
        /^\d+$/.test(id) && Number.isSafeInteger(imageId) && imageId > 0;
    if (!isValidId) {
        return new Response(null, { status: 404 });
    }

    const key = await findImageKeyAsync(services.db, imageId);
    if (!key) {
        return new Response(null, { status: 404 });
    }

    const { data: file, error } = services.storage.file(key);
    if (error) {
        logger.error("Failed to open image", error);
        return new Response(null, { status: 500 });
    }

    return createFileResponseAsync(file, {
        disposition,
        signedUrlExpiresInSeconds,
    });
}
