import { Html } from "@elysia/html";

export function ImageUploadForm({ error }: { error?: string }) {
    return (
        <form
            class="flex flex-col items-start gap-2"
            enctype="multipart/form-data"
            method="post"
            data-hx-post="/fragments/images/upload"
            data-hx-target="this"
            data-hx-swap="outerHTML"
        >
            <label class="flex max-w-full flex-col gap-2">
                PNG, JPEG or WebP
                <input
                    class="file:mr-2 file:border file:px-2 file:py-1"
                    data-js-image-preview=""
                    type="file"
                    name="image"
                    accept="image/png,image/jpeg,image/webp"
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
