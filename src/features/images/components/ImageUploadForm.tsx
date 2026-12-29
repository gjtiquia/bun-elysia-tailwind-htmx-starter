import { Html } from "@elysia/html";
import { imageFormatLabel, imageFormats } from "../supported-images";

const acceptedImageTypes = imageFormats
    .map(({ format }) => `image/${format}`)
    .join(",");

export function ImageUploadForm({ error }: { error?: string }) {
    return (
        <form
            class="flex flex-col items-start gap-2"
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
                    data-js-image-preview=""
                    type="file"
                    name="image"
                    accept={acceptedImageTypes}
                    required
                />
            </label>
            <p role="alert" hidden={!error}>
                {error}
            </p>
            <div data-js-image-preview-output="" hidden>
                <h2 class="font-bold">Preview</h2>
                <img alt="Selected image preview" class="max-h-56" />
                <button class="border px-2 py-1">Upload</button>
            </div>
        </form>
    );
}
