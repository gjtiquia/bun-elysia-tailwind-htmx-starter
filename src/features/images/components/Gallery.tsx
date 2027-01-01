import { Html } from "@elysia/html";
import type { DatabaseService, imagesTable } from "../../../db";
import { listImagesAsync } from "../service";

export async function Gallery({ db }: { db: DatabaseService }) {
    const images = await listImagesAsync(db);
    return (
        <section class="flex flex-col gap-2">
            <h2 class="font-bold">Gallery</h2>
            <ul id="gallery" class="space-y-4 wrap-anywhere">
                {images.map((image) => (
                    <GalleryItem image={image} />
                ))}
            </ul>
        </section>
    );
}

export function GalleryItem({
    image,
}: {
    image: typeof imagesTable.$inferSelect;
}) {
    const { id, filename, originalFilename, createdAt, lastModifiedAt } = image;

    return (
        <li>
            <div>id: {id}</div>
            <div>filename: {Bun.escapeHTML(filename)}</div>
            <div>originalFilename: {Bun.escapeHTML(originalFilename)}</div>
            <div>createdAt: {createdAt.toISOString()}</div>
            <div>lastModifiedAt: {lastModifiedAt.toISOString()}</div>
            <img
                class="max-h-40"
                alt={`Upload ${id}`}
                src={`/api/images/${id}`}
                loading="lazy"
            />
            <a class="underline" href={`/api/images/${id}/download`}>
                Download
            </a>
        </li>
    );
}
