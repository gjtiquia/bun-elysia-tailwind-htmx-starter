import type { Context } from "elysia";
import { Html } from "@elysia/html";
import type { Database } from "../../../db";
import { logger } from "../../../lib/logger";
import type { Storage } from "../../../lib/bun-storage";
import { GalleryItem } from "../../../features/images/components/Gallery";
import { ImageUploadForm } from "../../../features/images/components/ImageUploadForm";
import { uploadImageAsync } from "../../../features/images/service";
import { invalidImageMessage } from "../../../features/images/supported-images";

export function validationErrorFragment() {
    return <ImageUploadForm error="Choose an image." />;
}

export async function POST(
    db: Database,
    storage: Storage,
    file: File,
    set: Context["set"],
) {
    const { data: image, error } = await uploadImageAsync(db, storage, file);
    if (error === "invalid-image") {
        set.status = 422;
        return <ImageUploadForm error={invalidImageMessage} />;
    }

    if (error) {
        logger.error("Image upload failed", error);
        set.status = 500;
        return <ImageUploadForm error="Could not save the image." />;
    }

    // HTMX 4 processes this template separately from the form swap.
    const partial = { hx: "", type: "partial" };
    return (
        <>
            <ImageUploadForm />
            <template
                {...partial}
                data-hx-target="#gallery"
                data-hx-swap="prepend"
            >
                <GalleryItem image={image} />
            </template>
        </>
    );
}
