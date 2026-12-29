import { Html } from "@elysia/html";
import { imageFormatLabel, imageFormats } from "../supported-images";

const acceptedImageTypes = imageFormats
    .map(({ format }) => `image/${format}`)
    .join(",");

export function ImageUploadForm({ error }: { error?: string }) {
    return (
        <form
            class="flex flex-col items-start gap-2"
            data-js-image-preview=""
            enctype="multipart/form-data"
            method="post"
            data-hx-post="/fragments/images/upload"
            data-hx-target="this"
            data-hx-swap="outerHTML"
            data-hx-disable="find input, find button"
        >
            <label class="flex max-w-full flex-col gap-2">
                {imageFormatLabel}
                <input
                    class="file:mr-2 file:border file:px-2 file:py-1"
                    type="file"
                    disabled
                    accept={acceptedImageTypes}
                    required
                />
            </label>
            <p role="status" class="empty:hidden">
                Waiting for image processing. Enable JavaScript or reload to try
                again.
            </p>
            <p role="alert" hidden={!error}>
                {error}
            </p>
            <div data-js-image-preview-output="" hidden>
                <h2 class="font-bold">Preview</h2>
                <div data-js-picture="" class="[&_img]:max-h-56"></div>
                <div class="py-2 text-sm">
                    <p>
                        Original: <span data-js-original=""></span>
                    </p>
                    <p>
                        Processed: <span data-js-processed=""></span>
                    </p>
                </div>
                <button class="border px-2 py-1">Upload</button>
                <span class="htmx-indicator pl-2" role="status">
                    Uploading…
                </span>
            </div>
        </form>
    );
}
