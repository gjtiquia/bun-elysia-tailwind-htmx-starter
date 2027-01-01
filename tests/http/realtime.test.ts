import { expect, spyOn, test } from "bun:test";
import { createChatService } from "../../src/features/realtime/chat";
import { createTestAppAsync } from "../support/test-app";

test("only same-origin visitors can submit valid plain text", async () => {
    const { app } = await createTestAppAsync();
    const url = "http://localhost/api/realtime/messages";
    const clientKey = crypto.randomUUID();

    function postAsync(text: string, origin = "http://localhost") {
        return app.handle(
            new Request(url, {
                method: "POST",
                headers: {
                    origin,
                    host: "localhost",
                    "content-type": "application/json",
                },
                body: JSON.stringify({ clientKey, text, author: "Server" }),
            }),
        );
    }

    expect(
        (await postAsync("from elsewhere", "http://localhost:1234")).status,
    ).toBe(403);
    expect(
        (await postAsync("wrong protocol", "https://localhost")).status,
    ).toBe(403);
    expect((await postAsync("  ")).status).toBe(400);
    expect((await postAsync("<b>Hello</b>")).status).toBe(204);

    const response = await app.handle(new Request(url));
    expect(response.headers.get("cache-control")).toBe("no-store");
    const messages = await response.json();
    expect(messages).toHaveLength(1);
    expect(messages[0].text).toBe("<b>Hello</b>");
    expect(messages[0].author).toStartWith("User #");
    expect(Date.parse(messages[0].sentAt)).not.toBeNaN();
});

test("a browser can post through the HTTPS reverse proxy", async () => {
    const { app } = await createTestAppAsync({ environment: "production" });
    const response = await app.handle(
        new Request("http://127.0.0.1/api/realtime/messages", {
            method: "POST",
            headers: {
                origin: "https://example.test",
                host: "example.test",
                "x-forwarded-proto": "https",
                "content-type": "application/json",
            },
            body: JSON.stringify({
                clientKey: crypto.randomUUID(),
                text: "Hi",
            }),
        }),
    );
    expect(response.status).toBe(204);
});

test("an event stream starts with history, receives new posts and detaches on cancel", async () => {
    const chat = createChatService();
    chat.sendRandomNumber();
    const { app } = await createTestAppAsync({ chat });
    using unsubscribe = spyOn(chat, "unsubscribe");
    const response = await app.handle(
        new Request("http://localhost/api/realtime/events"),
    );
    expect(response.headers.get("content-type")).toStartWith(
        "text/event-stream",
    );
    expect(response.headers.get("cache-control")).toContain("no-store");
    if (!response.body) throw new Error("Missing event stream");
    const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
    expect((await reader.read()).value).toBe(
        `data: ${JSON.stringify(chat.messages)}\n\n`,
    );

    expect(chat.send(crypto.randomUUID(), "Hello")).toBeNull();
    expect((await reader.read()).value).toBe(
        `data: ${JSON.stringify(chat.messages)}\n\n`,
    );
    await reader.cancel();
    expect(unsubscribe).toHaveBeenCalled();
});

test("an already disconnected event stream leaves no subscriber", async () => {
    const { app, services } = await createTestAppAsync();
    using subscribe = spyOn(services.chat, "subscribe");
    const request = new Request("http://localhost/api/realtime/events", {
        signal: AbortSignal.abort(),
    });
    const response = await app.handle(request);
    expect(response.status).toBe(200);
    expect(subscribe).not.toHaveBeenCalled();
    expect(await response.text()).toBe("");
});

test("a WebSocket upgrade from another origin is refused", async () => {
    const { app } = await createTestAppAsync();
    const response = await app.handle(
        new Request("http://localhost/api/realtime/websocket", {
            headers: {
                host: "localhost",
                origin: "https://other.example",
                upgrade: "websocket",
            },
        }),
    );
    expect(response.status).toBe(403);
});
