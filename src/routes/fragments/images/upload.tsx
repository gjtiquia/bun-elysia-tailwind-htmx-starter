import { Html } from "@elysia/html";
import type { Services } from "../../../router";
import { logger } from "../../../lib/logger";
import { GalleryItem } from "../../../features/images/components/Gallery";
import { ImageUploadForm } from "../../../features/images/components/ImageUploadForm";
import { uploadImageAsync } from "../../../features/images/service";
import { invalidImageMessage } from "../../../features/images/supported-images";

export function renderValidationError() {
    return <ImageUploadForm error="Choose an image." />;
}

export async function POST(services: Services, inputs: { image: File }) {
    const { data: image, error } = await uploadImageAsync(
        services.db,
        services.storage,
        inputs.image,
    );
    if (error === "invalid-image") {
        return retryForm(422, invalidImageMessage);
    }

    if (error) {
        logger.error("Image upload failed", error);
        return retryForm(500, "Could not save the image.");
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

function retryForm(status: number, message: string) {
    return new Response(String(<ImageUploadForm error={message} />), {
        status,
        headers: { "content-type": "text/html; charset=utf-8" },
    });
}
