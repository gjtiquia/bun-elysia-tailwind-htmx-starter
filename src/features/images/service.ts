import { desc, eq } from "drizzle-orm";
import type { Database } from "../../db";
import { imagesTable } from "../../db/schema";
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

export async function uploadImageAsync(
    db: Database,
    storage: Storage,
    file: File,
) {
    const extension = await imageExtensionAsync(file);
    if (!extension) {
        return "Choose a valid PNG, JPEG or WebP.";
    }

    const filename = `${crypto.randomUUID()}.${extension}`;
    const destination = storage.file(filename);
    await Bun.write(destination, file);

    const now = new Date();
    try {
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
    } catch (error) {
        await deleteIfExistsAsync(destination);
        throw error;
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
