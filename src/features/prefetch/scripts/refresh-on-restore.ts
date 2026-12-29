export function initRefreshOnRestore() {
    const page = document.querySelector<HTMLElement>(
        "[data-js-refresh-on-restore]",
    );
    if (!page) return;

    // Back can restore even a no-store page without a request. Don't flash the old data.
    window.addEventListener("pagehide", (event) => {
        if (event.persisted) page.style.visibility = "hidden";
    });
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) location.reload();
    });
}
