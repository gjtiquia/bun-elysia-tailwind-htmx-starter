import { processImageAsync } from "./process-image";

const formSelector = "form[data-js-image-preview]";

export function initImagePreview() {
    const form = document.querySelector<HTMLFormElement>(formSelector);
    if (!form) return;

    if (!("htmx" in window)) {
        form.querySelector('[role="status"]')!.textContent = "";
        const error = form.querySelector<HTMLElement>('[role="alert"]')!;
        error.textContent =
            "Image upload is unavailable. Reload the page to try again.";
        error.hidden = false;
        form.addEventListener("submit", (event) => event.preventDefault());
        return;
    }

    initUploadForm(form);

    // HTMX replaces the whole form after each upload, including validation failures.
    document.addEventListener("htmx:after:init", ({ target }) => {
        if (target instanceof HTMLFormElement && target.matches(formSelector)) {
            initUploadForm(target);
        }
    });
}

function initUploadForm(form: HTMLFormElement) {
    const picker = form.querySelector<HTMLInputElement>('input[type="file"]')!;
    // The initial form can also receive htmx:after:init, depending on script timing.
    if (!picker.disabled) return;

    const error = form.querySelector<HTMLElement>('[role="alert"]')!;
    const status = form.querySelector<HTMLElement>('[role="status"]')!;
    const preview = form.querySelector<HTMLElement>(
        "[data-js-image-preview-output]",
    )!;
    const picture = preview.querySelector<HTMLElement>("[data-js-picture]")!;
    const originalInfo =
        preview.querySelector<HTMLElement>("[data-js-original]")!;
    const processedInfo = preview.querySelector<HTMLElement>(
        "[data-js-processed]",
    )!;
    let selectionId = 0;
    let upload: File | undefined;

    picker.disabled = false;
    status.textContent = "";

    // The picker has no name. HTMX builds FormData from the form, never from the raw selection.
    form.addEventListener("formdata", ({ formData }) => {
        if (upload) formData.set("image", upload);
    });
    form.addEventListener("htmx:config:request", (event) => {
        if (!upload) return event.preventDefault();
        error.hidden = true;
    });
    form.addEventListener("htmx:error", () => {
        error.textContent =
            "Could not confirm the upload. Reload to check the gallery before trying again.";
        error.hidden = false;
    });

    picker.addEventListener("change", async () => {
        // Reselecting the same path can replace the File without firing another change.
        const currentSelectionId = ++selectionId;
        upload = undefined;
        preview.hidden = true;
        picture.replaceChildren();
        error.hidden = true;
        status.textContent = "";

        const file = picker.files?.[0];
        if (!file) return;

        status.textContent = "Processing image…";
        const { data, error: processingError } = await processImageAsync(file);
        if (selectionId !== currentSelectionId) return;

        status.textContent = "";
        if (!data) {
            picker.value = "";
            error.textContent = processingError;
            error.hidden = false;
            return;
        }

        const { original, preview: image } = data;
        upload = data.upload;
        image.alt = "Selected image preview";
        picture.replaceChildren(image);

        const format =
            upload === file
                ? original.format
                : upload.type.slice("image/".length);
        originalInfo.textContent = describeImage(
            original.width,
            original.height,
            file.size,
            original.format,
        );
        processedInfo.textContent = describeImage(
            image.naturalWidth,
            image.naturalHeight,
            upload.size,
            format,
        );
        status.textContent =
            upload === file
                ? "No resize needed. Original file and metadata will be uploaded."
                : `${describeChange(file.size, upload.size)} Only the resized still image will be uploaded.`;
        preview.hidden = false;
    });
}

function describeImage(
    width: number,
    height: number,
    sizeBytes: number,
    format: string,
) {
    return `${width} × ${height} · ${formatSize(sizeBytes)} · ${format.toUpperCase()}`;
}

function formatSize(sizeBytes: number) {
    if (sizeBytes < 1000) return `${sizeBytes} B`;
    if (sizeBytes < 1_000_000) return `${(sizeBytes / 1000).toFixed(1)} kB`;
    return `${(sizeBytes / 1_000_000).toFixed(2)} MB`;
}

function describeChange(originalBytes: number, processedBytes: number) {
    const change = Math.round(100 * (processedBytes / originalBytes - 1));
    if (change === -100) return "Over 99% smaller.";
    if (change === 0) return "About the same size.";
    return `${Math.abs(change)}% ${change < 0 ? "smaller" : "larger"}.`;
}
