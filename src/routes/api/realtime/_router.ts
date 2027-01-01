import { Elysia, t } from "elysia";
import type { Services } from "../../../router";
import * as messages from "./messages";
import * as events from "./events";

const message = t.Object({
    clientKey: t.String({ format: "uuid" }),
    text: t.String(),
});

export default function router(services: Services) {
    return new Elysia({ prefix: "/realtime" })
        .get("/messages", () => messages.GET(services))
        .post("/messages", ({ body }) => messages.POST(services, body), {
            body: message,
            beforeHandle: checkOrigin,
        })
        .get("/events", ({ request }) => events.GET(request, services))
        .ws("/websocket", {
            beforeHandle: checkOrigin,
            body: message,
            open(ws) {
                services.chat.subscribe(ws.id, (snapshot) => {
                    // Bun returns -1 for backpressure or 0 for a dropped send. Reconnect for the current room.
                    if (ws.send(snapshot) <= 0) ws.terminate();
                });
            },
            message(ws, body) {
                const error = services.chat.send(body.clientKey, body.text);
                if (error) ws.close(1008, "Invalid message");
            },
            close(ws) {
                services.chat.unsubscribe(ws.id);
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
