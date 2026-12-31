import { Elysia, t } from "elysia";
import type { Chat } from "../../../features/realtime/chat";
import * as messages from "./messages";
import * as events from "./events";

const message = t.Object({
    clientKey: t.String({ format: "uuid" }),
    text: t.String(),
});

export default function router(chat: Chat) {
    return new Elysia({ prefix: "/realtime" })
        .get("/messages", () => messages.GET(chat))
        .post(
            "/messages",
            ({ body }) => messages.POST(chat, body.clientKey, body.text),
            {
                body: message,
                beforeHandle: checkOrigin,
            },
        )
        .get("/events", ({ request }) => events.GET(chat, request))
        .ws("/websocket", {
            beforeHandle: checkOrigin,
            body: message,
            open(ws) {
                chat.subscribe(ws.id, (snapshot) => {
                    // Bun returns -1 for backpressure or 0 for a dropped send. Reconnect for the current room.
                    if (ws.send(snapshot) <= 0) ws.terminate();
                });
            },
            message(ws, body) {
                const error = chat.send(body.clientKey, body.text);
                if (error) ws.close(1008, "Invalid message");
            },
            close(ws) {
                chat.unsubscribe(ws.id);
            },
        });
}

function checkOrigin({ request }: { request: Request }) {
    const origin = request.headers.get("origin");
    // Caddy preserves Host and forwards the browser's protocol to the loopback listener.
    const protocol =
        request.headers.get("x-forwarded-proto") ??
        new URL(request.url).protocol.slice(0, -1);
    const host = request.headers.get("host");
    if (!host || origin !== `${protocol}://${host}`)
        return new Response("Forbidden", { status: 403 });
}
