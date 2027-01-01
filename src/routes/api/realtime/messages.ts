import type { Services } from "../../../router";

export function GET(services: Services) {
    return Response.json(services.chat.messages, {
        headers: { "cache-control": "no-store" },
    });
}

export function POST(
    services: Services,
    inputs: { clientKey: string; text: string },
) {
    const error = services.chat.send(inputs.clientKey, inputs.text);
    if (error) return new Response("Invalid message", { status: 400 });

    return new Response(null, { status: 204 });
}
