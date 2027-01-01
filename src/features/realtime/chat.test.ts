import { expect, test } from "bun:test";
import {
    createChatService,
    getClientName,
    maxMessageLength,
    type Message,
} from "./chat";

test("a new subscriber sees the room, then messages from visitors and the server", () => {
    const chat = createChatService();
    const clientKey = crypto.randomUUID();
    expect(chat.send(clientKey, " Hi ")).toBeNull();

    const snapshots: (readonly Message[])[] = [];
    chat.subscribe("viewer", (messages) => snapshots.push(messages));
    chat.sendRandomNumber();
    chat.unsubscribe("viewer");
    expect(chat.send(clientKey, "Bye")).toBeNull();

    expect(snapshots).toHaveLength(2);
    expect(snapshots[0]).toEqual([
        expect.objectContaining({
            author: getClientName(clientKey),
            text: "Hi",
        }),
    ]);
    expect(snapshots[1][1]).toMatchObject({
        author: "Server",
        text: expect.stringMatching(/^\d{6}$/),
    });
    expect(chat.messages[2].author).toBe(chat.messages[0].author);
    expect(JSON.stringify(chat.messages)).not.toContain(clientKey);
});

test("blank and oversized messages never enter the room", () => {
    const chat = createChatService();
    const clientKey = crypto.randomUUID();
    expect(chat.send(clientKey, "  ")).toBeInstanceOf(Error);
    expect(
        chat.send(clientKey, "x".repeat(maxMessageLength + 1)),
    ).toBeInstanceOf(Error);
    expect(chat.messages).toHaveLength(0);
    expect(chat.send(clientKey, "x".repeat(maxMessageLength))).toBeNull();
});

test("the latest 20 messages include server posts", () => {
    const chat = createChatService();
    const clientKey = crypto.randomUUID();
    for (let i = 1; i <= 20; i++)
        expect(chat.send(clientKey, String(i))).toBeNull();
    chat.sendRandomNumber();
    expect(chat.messages).toHaveLength(20);
    expect(chat.messages[0].text).toBe("2");
    expect(chat.messages[19].author).toBe("Server");
});
