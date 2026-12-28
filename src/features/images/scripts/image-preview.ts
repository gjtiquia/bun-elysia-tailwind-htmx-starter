import { tryCatchAsync } from "../../../lib/try-catch";
import {
    findImageFormatForFilename,
    invalidImageMessage,
} from "../supported-images";

export function initImagePreview() {
    // HTMX replaces the whole form after each upload.
    document.addEventListener("change", async ({ target }) => {
        if (
            !(target instanceof HTMLInputElement) ||
            !target.matches("[data-js-image-preview]")
        ) {
            return;
        }

        const preview = target.form?.querySelector<HTMLElement>(
            "[data-js-image-preview-output]",
        );
        const image = preview?.querySelector("img");
        const errorElement =
            target.form?.querySelector<HTMLElement>('[role="alert"]');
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
