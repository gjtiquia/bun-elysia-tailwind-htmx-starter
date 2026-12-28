import type { Database } from "../../../db";
import { logger } from "../../../lib/logger";
import type { Storage } from "../../../lib/bun-storage";
import { createFileResponseAsync } from "../../../lib/bun-storage/file-response";
import { findImageKeyAsync } from "../../../features/images/service";

// The browser follows the redirect immediately, so the signed link only needs to last a minute.
const signedUrlExpiresInSeconds = 60;

export async function GET(
    db: Database,
    storage: Storage,
    id: string,
    disposition: "inline" | "attachment",
) {
    const imageId = Number(id);
    const isValidId =
        /^\d+$/.test(id) && Number.isSafeInteger(imageId) && imageId > 0;
    if (!isValidId) {
        return new Response(null, { status: 404 });
    }

    const key = await findImageKeyAsync(db, imageId);
    if (!key) {
        return new Response(null, { status: 404 });
    }

    const { data: file, error } = storage.file(key);
    if (error) {
        logger.error("Failed to open image", error);
        return new Response(null, { status: 500 });
    }

    return createFileResponseAsync(file, {
        disposition,
        signedUrlExpiresInSeconds,
    });
}
