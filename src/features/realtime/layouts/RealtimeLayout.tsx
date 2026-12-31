import { Html } from "@elysia/html";
import { BaseLayout } from "../../../frontend/layouts/BaseLayout";
import {
    getClientName,
    historyLimit,
    maxMessageLength,
    serverIntervalSeconds,
} from "../chat";

const pages = {
    polling: "Polling",
    sse: "SSE",
    websocket: "WebSocket",
};

export function RealtimeLayout({
    current,
    children,
}: {
    current: keyof typeof pages;
    children: JSX.Element;
}) {
    const clientKey = crypto.randomUUID();
    return (
        <BaseLayout title={`Starter - Real-time - ${pages[current]}`}>
            <main class="flex max-w-2xl flex-col gap-4 p-4">
                <h1 class="font-bold">Real-time: {pages[current]}</h1>
                <nav
                    aria-label="Real-time examples"
                    class="flex flex-wrap gap-4"
                >
                    {Object.entries(pages).map(([path, name]) =>
                        path === current ? (
                            <span aria-current="page">{name}</span>
                        ) : (
                            <a class="underline" href={`/realtime/${path}`}>
                                {name}
                            </a>
                        ),
                    )}
                </nav>
                {children}
                <p>Open two tabs to try the same public room.</p>
                <section
                    data-js-realtime={current}
                    data-js-client-key={clientKey}
                    class="flex flex-col gap-2"
                >
                    <div class="flex flex-wrap justify-between gap-2">
                        <span>You: {getClientName(clientKey)}</span>
                        <output>Connecting…</output>
                    </div>
                    <ol
                        aria-label="Messages"
                        role="log"
                        tabindex="0"
                        class="flex h-52 flex-col gap-1 overflow-y-auto border p-2 sm:h-64"
                    ></ol>
                    <form class="flex gap-2">
                        <input
                            aria-label="Message"
                            placeholder="Message"
                            class="min-w-0 flex-1 border p-2"
                            required
                            maxlength={maxMessageLength}
                            autocomplete="off"
                        />
                        <button
                            class="border px-3 disabled:opacity-50"
                            disabled
                        >
                            Send
                        </button>
                    </form>
                    <p role="alert" class="empty:hidden"></p>
                    <noscript>Enable JavaScript to join the room.</noscript>
                </section>
                <p>
                    The server posts a random number every{" "}
                    {serverIntervalSeconds} seconds. It keeps the last{" "}
                    {historyLimit} messages in memory until restart.
                </p>
            </main>
        </BaseLayout>
    );
}
