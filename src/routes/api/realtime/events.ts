import type { Chat } from "../../../features/realtime/chat";

export function GET(chat: Chat, request: Request) {
    const id = crypto.randomUUID();
    const encoder = new TextEncoder();
    const unsubscribe = () => chat.unsubscribe(id);
    const stream = new ReadableStream({
        start(controller) {
            if (request.signal.aborted) {
                controller.close();
                return;
            }
            request.signal.addEventListener("abort", unsubscribe, {
                once: true,
            });
            chat.subscribe(id, (messages) => {
                // Let a slow reader reconnect for a fresh snapshot instead of queuing stale snapshots.
                if (controller.desiredSize === 0) {
                    unsubscribe();
                    controller.close();
                    return;
                }
                controller.enqueue(
                    encoder.encode(`data: ${JSON.stringify(messages)}\n\n`),
                );
            });
        },
        cancel: unsubscribe,
    });

    return new Response(stream, {
        headers: {
            "content-type": "text/event-stream",
            "cache-control": "no-store, no-transform",
        },
    });
}
