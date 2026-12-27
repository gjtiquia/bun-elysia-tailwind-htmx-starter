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
        const error = target.form?.querySelector<HTMLElement>('[role="alert"]');
        if (!preview || !image || !error) return;

        preview.hidden = true;
        image.removeAttribute("src");
        error.hidden = true;

        const file = target.files?.[0];
        if (!file) return;

        error.textContent = "Choose a valid PNG, JPEG or WebP.";
        if (!/\.(png|jpe?g|webp)$/i.test(file.name)) {
            error.hidden = false;
            return;
        }

        const url = URL.createObjectURL(file);
        image.src = url;
        try {
            await image.decode();
            if (image.src === url) preview.hidden = false;
        } catch {
            if (image.src === url) error.hidden = false;
        } finally {
            URL.revokeObjectURL(url);
        }
    });
}
