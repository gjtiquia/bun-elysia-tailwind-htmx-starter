import type { Context } from "elysia";
import { Html } from "@elysia/html";
import type { Database } from "../../../db";
import type { Storage } from "../../../storage";
import { GalleryItem } from "../../../features/images/components/Gallery";
import { ImageUploadForm } from "../../../features/images/components/ImageUploadForm";
import { tryCatchAsync } from "../../../lib/try-catch";
import { uploadImageAsync } from "../../../features/images/service";

export function validationErrorFragment() {
    return <ImageUploadForm error="Choose an image." />;
}

export async function POST(
    db: Database,
    storage: Storage,
    file: File,
    set: Context["set"],
) {
    const { data, error } = await tryCatchAsync(
        uploadImageAsync(db, storage, file),
    );
    if (error) {
        console.error("Image upload failed", error);
        set.status = 500;
        return <ImageUploadForm error="Could not save the image." />;
    }

    if (typeof data === "string") {
        set.status = 422;
        return <ImageUploadForm error={data} />;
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
                <GalleryItem image={data} />
            </template>
        </>
    );
}
