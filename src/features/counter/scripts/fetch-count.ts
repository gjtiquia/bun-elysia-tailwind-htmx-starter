import { tryCatchAsync, type Result } from "../../../lib/try-catch";

export function initFetchCount() {
    const root = document.querySelector("[data-js-fetch-count]");
    const button = root?.querySelector("button");
    const output = root?.querySelector("output");
    if (!button || !output) return;

    button.addEventListener("click", async () => {
        button.disabled = true;
        output.textContent = "Fetching JSON…";

        const { data, error } = await fetchCountJsonAsync();
        output.textContent = error ? "Could not fetch the count." : data;
        button.disabled = false;
    });
}

async function fetchCountJsonAsync(): Promise<Result<string>> {
    const { data: response, error } = await tryCatchAsync(() =>
        fetch("/api/count", { cache: "no-store" }),
    );
    if (error) return { data: null, error };
    if (!response.ok) {
        const error = new Error(
            `Count request failed with HTTP ${response.status}.`,
        );
        return { data: null, error };
    }

    const { data: countJson, error: parseError } = await tryCatchAsync(
        async () => {
            const body = await response.json();
            return JSON.stringify(body);
        },
    );
    if (parseError) return { data: null, error: parseError };

    return { data: countJson, error: null };
}
