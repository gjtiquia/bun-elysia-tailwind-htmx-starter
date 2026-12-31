import { expect, test, type WebSocketRoute } from "@playwright/test";

test("three tabs share one chat over polling, SSE and WebSocket", async ({
    page,
    context,
}) => {
    const polling = page;
    const sse = await context.newPage();
    const socket = await context.newPage();
    let pollCount = 0;
    polling.on("request", (request) => {
        if (
            request.method() === "GET" &&
            request.url().endsWith("/api/realtime/messages")
        )
            pollCount++;
    });
    const events = sse.waitForResponse("**/api/realtime/events");
    const connection = socket.waitForEvent("websocket");
    await polling.setViewportSize({ width: 320, height: 640 });
    await polling.goto("/");
    await polling.getByRole("link", { name: "Real-time" }).click();
    await expect(polling).toHaveURL(/\/realtime\/polling$/);
    const examples = polling.getByRole("navigation", {
        name: "Real-time examples",
    });
    await expect(examples.getByRole("link", { name: "SSE" })).toHaveAttribute(
        "href",
        "/realtime/sse",
    );
    await sse.goto("/realtime/sse");
    await socket.goto("/realtime/websocket");

    expect((await events).headers()["content-type"]).toContain(
        "text/event-stream",
    );
    const ws = await connection;
    const frame = ws.waitForEvent("framesent");
    const tabs = [polling, sse, socket];
    const sent = new Map<string, string>();
    const run = crypto.randomUUID();
    for (const tab of tabs) {
        await expect(tab.getByRole("status")).toHaveText("Connected");
        const author = await tab.getByText(/^You: /).innerText();
        const text = `<em>Hello from ${new URL(tab.url()).pathname}</em> ${run}`;
        sent.set(author.slice("You: ".length), text);
        await tab.getByRole("textbox").fill(text);
        await tab.getByRole("button", { name: "Send" }).click();
    }
    expect(sent.size).toBe(3);
    expect((await frame).payload.toString()).toContain(
        "Hello from /realtime/websocket",
    );

    for (const tab of tabs) {
        const messages = tab.getByRole("log");
        for (const [author, text] of sent) {
            await expect(messages.getByText(text)).toHaveCount(1);
            await expect(messages.getByText(text)).toContainText(author);
        }
        await expect(messages).toContainText(/Server: \d{6}/, {
            timeout: 9000,
        });
    }
    expect(pollCount).toBeGreaterThan(1);
});

test("a lost WebSocket recovers the latest 20 messages without losing the draft", async ({
    page,
    request,
}) => {
    let connection: WebSocketRoute | undefined;
    await page.routeWebSocket("**/api/realtime/websocket", (ws) => {
        ws.connectToServer();
        connection = ws;
    });
    await page.goto("/realtime/websocket");
    const status = page.getByRole("status");
    await expect(status).toHaveText("Connected");
    const draft = page.getByRole("textbox");
    await draft.fill("Not sent yet");
    if (!connection) throw new Error("No WebSocket connection");
    await connection.close();
    await expect(status).toHaveText("Reconnecting…");
    await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();

    const origin = new URL(page.url()).origin;
    const clientKey = crypto.randomUUID();
    for (let i = 1; i <= 21; i++) {
        const response = await request.post("/api/realtime/messages", {
            headers: { origin },
            data: { clientKey, text: `During disconnect (${i})` },
        });
        expect(response.status()).toBe(204);
    }

    await expect(status).toHaveText("Connected");
    const messages = page.getByRole("log");
    await expect(messages.getByRole("listitem")).toHaveCount(20);
    await expect(messages).not.toContainText("During disconnect (1)");
    await expect(messages).toContainText("During disconnect (21)");
    await expect(draft).toHaveValue("Not sent yet");
});

test("the socket rejects a blank message", async ({ page }) => {
    await page.goto("/");
    const code = await page.evaluate(
        () =>
            new Promise<number>((resolve) => {
                const socket = new WebSocket(
                    `ws://${location.host}/api/realtime/websocket`,
                );
                socket.onopen = () =>
                    socket.send(
                        JSON.stringify({
                            clientKey: crypto.randomUUID(),
                            text: " ",
                        }),
                    );
                socket.onclose = (event) => resolve(event.code);
            }),
    );
    expect(code).toBe(1008);
});
