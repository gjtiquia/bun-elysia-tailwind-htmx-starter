import { desc, eq } from "drizzle-orm";
import type { DatabaseService } from "../../db";
import { imagesTable } from "../../db/schema";
import { logger } from "../../lib/logger";
import { tryCatchAsync, type Result } from "../../lib/try-catch";
import {
    deleteIfExistsAsync,
    type StorageService,
    type StorageFile,
} from "../../lib/bun-storage";
import { tryDetectImageExtensionAsync } from "./image-format";
import { createImageKey, isImageKey } from "./image-key";

export async function listImageMetadataAsync(db: DatabaseService) {
    const images = await db
        .select({
            filename: imagesTable.filename,
            lastModifiedAt: imagesTable.lastModifiedAt,
        })
        .from(imagesTable);

    return images;
}

export async function listImagesAsync(db: DatabaseService) {
    const images = await db
        .select()
        .from(imagesTable)
        .orderBy(desc(imagesTable.id));
    return images;
}

type UploadImageError = "invalid-image" | Error;

export async function uploadImageAsync(
    db: DatabaseService,
    storage: StorageService,
    file: File,
): Promise<Result<typeof imagesTable.$inferSelect, UploadImageError>> {
    const extension = await tryDetectImageExtensionAsync(file);
    if (!extension) {
        return { data: null, error: "invalid-image" };
    }

    const filename = createImageKey(extension);
    const { data: destination, error: fileError } = storage.file(filename);
    if (fileError) return { data: null, error: fileError };

    let wasFileWritten = false;
    const { data: image, error } = await tryCatchAsync(async () => {
        await Bun.write(destination, file);
        wasFileWritten = true;

        const now = new Date();
        const [image] = await db
            .insert(imagesTable)
            .values({
                filename,
                originalFilename: file.name,
                createdAt: now,
                lastModifiedAt: now,
            })
            .returning();

        return image;
    });

    if (error) {
        if (wasFileWritten) {
            await cleanupFailedUploadAsync(destination);
        }
        return { data: null, error };
    }

    return { data: image, error: null };
}

async function cleanupFailedUploadAsync(file: StorageFile) {
    const error = await deleteIfExistsAsync(file);
    if (error) {
        logger.error("Failed to clean up uploaded file", error);
    }
}

export async function findImageKeyAsync(db: DatabaseService, id: number) {
    const [image] = await db
        .select({ filename: imagesTable.filename })
        .from(imagesTable)
        .where(eq(imagesTable.id, id));
    if (!image) return undefined;

    // Only serve keys generated for validated uploads, never arbitrary stored files.
    if (!isImageKey(image.filename)) return undefined;

    return image.filename;
}
