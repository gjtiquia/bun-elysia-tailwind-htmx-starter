import { Html } from "@elysia/html";

export function Navigation() {
    return (
        <nav aria-label="Main" class="flex flex-wrap gap-4 px-4 pt-4">
            <a class="underline" href="/">
                Home
            </a>
            <a class="underline" href="/counter">
                Counter
            </a>
            <a class="underline" href="/images">
                Images
            </a>
            <a class="underline" href="/account">
                Account
            </a>
            <a class="underline" href="/prefetch">
                Prefetch
            </a>
            <a class="underline" href="/realtime">
                Real-time
            </a>
        </nav>
    );
}
