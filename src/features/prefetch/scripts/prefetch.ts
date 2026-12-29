const hoverDelayMs = 80;

export function initPrefetch() {
    const hintedUrls = new Set<string>();
    const links = document.querySelectorAll<HTMLAnchorElement>(
        "a[data-js-prefetch]",
    );
    for (const link of links) {
        let timer: number;
        link.addEventListener("pointerenter", (event) => {
            if (event.pointerType !== "mouse" || event.buttons) return;
            timer = window.setTimeout(() => prefetch(link), hoverDelayMs);
        });
        link.addEventListener("pointerleave", () => clearTimeout(timer));
        link.addEventListener("pointerdown", () => clearTimeout(timer));
    }

    function prefetch(link: HTMLAnchorElement) {
        if (link.origin !== location.origin || hintedUrls.has(link.href))
            return;

        const hint = document.createElement("link");
        hint.rel = "prefetch";
        hint.href = link.href;
        document.head.append(hint);
        hintedUrls.add(link.href);
    }
}
