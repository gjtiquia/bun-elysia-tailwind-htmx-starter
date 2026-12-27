import { tryCatchAsync } from "../../../lib/try-catch";

export function initFetchCount() {
    const root = document.querySelector("[data-js-fetch-count]");
    const button = root?.querySelector("button");
    const output = root?.querySelector("output");
    if (!button || !output) return;

    button.addEventListener("click", async () => {
        button.disabled = true;
        output.textContent = "Fetching JSON…";

        const { data, error } = await tryCatchAsync(fetchCountAsync());
        output.textContent = error ? "Could not fetch the count." : data;
        button.disabled = false;
    });
}

async function fetchCountAsync() {
    const response = await fetch("/api/count", { cache: "no-store" });
    if (!response.ok) {
        throw new Error(`Count request failed with HTTP ${response.status}.`);
    }

    return JSON.stringify(await response.json());
}
