import { tryCatchAsync } from "../../../lib/try-catch";
import {
    findImageFormatForFilename,
    invalidImageMessage,
} from "../supported-images";

const pickerSelector = "[data-js-image-preview]";
const errorSelector = '[role="alert"]';

export function initImagePreview() {
    if (!("htmx" in window)) {
        const picker = document.querySelector<HTMLInputElement>(pickerSelector);
        const form = picker?.form;
        if (!picker || !form) return;

        form.addEventListener("submit", (event) => event.preventDefault());
        picker.disabled = true;

        const errorElement = form.querySelector<HTMLElement>(errorSelector);
        if (errorElement) {
            errorElement.textContent =
                "Image upload is unavailable. Reload the page to try again.";
            errorElement.hidden = false;
        }
        return;
    }

    // HTMX replaces the whole form after each upload.
    document.addEventListener("change", async ({ target }) => {
        if (
            !(target instanceof HTMLInputElement) ||
            !target.matches(pickerSelector)
        ) {
            return;
        }

        const preview = target.form?.querySelector<HTMLElement>(
            "[data-js-image-preview-output]",
        );
        const image = preview?.querySelector("img");
        const errorElement =
            target.form?.querySelector<HTMLElement>(errorSelector);
        if (!preview || !image || !errorElement) return;

        preview.hidden = true;
        image.removeAttribute("src");
        errorElement.hidden = true;

        const file = target.files?.[0];
        if (!file) return;

        errorElement.textContent = invalidImageMessage;
        if (!findImageFormatForFilename(file.name)) {
            errorElement.hidden = false;
            return;
        }

        const url = URL.createObjectURL(file);
        image.src = url;
        const { error } = await tryCatchAsync(() => image.decode());
        URL.revokeObjectURL(url);

        if (image.src !== url) return;
        if (error) {
            errorElement.hidden = false;
            return;
        }

        preview.hidden = false;
    });
}
