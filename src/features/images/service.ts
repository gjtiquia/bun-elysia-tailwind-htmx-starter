import type { BunFile, S3File } from "bun";
import { desc, eq } from "drizzle-orm";
import type { Database } from "../../db";
import { imagesTable } from "../../db/schema";
import { tryCatchAsync, type Result } from "../../lib/try-catch";
import { deleteIfExistsAsync, type Storage } from "../../storage";
import { imageExtensionAsync } from "./image-format";

export async function listImageMetadataAsync(db: Database) {
    const images = await db
        .select({
            filename: imagesTable.filename,
            lastModifiedAt: imagesTable.lastModifiedAt,
        })
        .from(imagesTable);

    return images;
}

export async function listImagesAsync(db: Database) {
    const images = await db
        .select()
        .from(imagesTable)
        .orderBy(desc(imagesTable.id));
    return images;
}

type UploadImageError = "invalid-image" | Error;

export async function uploadImageAsync(
    db: Database,
    storage: Storage,
    file: File,
): Promise<Result<typeof imagesTable.$inferSelect, UploadImageError>> {
    const extension = await imageExtensionAsync(file);
    if (!extension) {
        return { data: null, error: "invalid-image" };
    }

    const filename = `${crypto.randomUUID()}.${extension}`;
    const { data: destination, error: fileError } = storage.file(filename);
    if (fileError) return { data: null, error: fileError };

    let written = false;
    const { data: image, error } = await tryCatchAsync(async () => {
        await Bun.write(destination, file);
        written = true;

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
        if (written) {
            await cleanupFailedUploadAsync(destination);
        }
        return { data: null, error };
    }

    return { data: image, error: null };
}

async function cleanupFailedUploadAsync(file: BunFile | S3File) {
    const error = await deleteIfExistsAsync(file);
    if (error) {
        console.error("Failed to clean up uploaded file", error);
    }
}

export async function findImageKeyAsync(db: Database, id: number) {
    const [image] = await db
        .select({ filename: imagesTable.filename })
        .from(imagesTable)
        .where(eq(imagesTable.id, id));
    if (!image) return undefined;

    // Only serve keys generated for validated uploads, never arbitrary stored files.
    if (
        !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(png|jpg|webp)$/.test(
            image.filename,
        )
    ) {
        return undefined;
    }

    return image.filename;
}
