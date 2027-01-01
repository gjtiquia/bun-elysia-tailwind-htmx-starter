import { createHash, randomInt } from "node:crypto";

export const historyLimit = 20;
export const serverIntervalSeconds = 5;
export const maxMessageLength = 280;

export interface Message {
    id: string;
    author: string;
    text: string;
    sentAt: string;
}

export type ChatService = ReturnType<typeof createChatService>;
type Subscriber = (messages: readonly Message[]) => void;

export function startServerMessages(chat: ChatService) {
    return setInterval(
        chat.sendRandomNumber,
        serverIntervalSeconds * 1000,
    ).unref();
}

// One anonymous label per page, not an account. Don't broadcast the key or keep a registry of past visitors.
export function getClientName(clientKey: string) {
    const id = createHash("sha256").update(clientKey).digest("hex").slice(0, 8);
    return `User #${id}`;
}

export function createChatService() {
    let messages: Message[] = [];
    const subscribers = new Map<string, Subscriber>();

    function publish(author: string, text: string) {
        const message = {
            id: crypto.randomUUID(),
            author,
            text,
            sentAt: new Date().toISOString(),
        };
        messages = [...messages, message].slice(-historyLimit);
        for (const notify of subscribers.values()) notify(messages);
    }

    return {
        get messages(): readonly Message[] {
            return messages;
        },

        send(clientKey: string, text: string) {
            const trimmed = text.trim();
            if (!trimmed || text.length > maxMessageLength)
                return new Error("Invalid message");

            publish(getClientName(clientKey), trimmed);
            return null;
        },

        sendRandomNumber() {
            publish("Server", String(randomInt(100000, 1000000)));
        },

        // The whole room fits in one snapshot. A reconnect needs no cursor or missed-event replay.
        subscribe(id: string, notify: Subscriber) {
            subscribers.set(id, notify);
            notify(messages);
        },

        unsubscribe(id: string) {
            subscribers.delete(id);
        },
    };
}
