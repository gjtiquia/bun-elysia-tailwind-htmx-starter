import type { Chat } from "../../../features/realtime/chat";

export function GET(chat: Chat) {
    return Response.json(chat.messages, {
        headers: { "cache-control": "no-store" },
    });
}

export function POST(chat: Chat, clientKey: string, text: string) {
    const error = chat.send(clientKey, text);
    if (error) return new Response("Invalid message", { status: 400 });

    return new Response(null, { status: 204 });
}
