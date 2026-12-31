import { tryCatchAsync, tryCatchSync } from "../../../lib/try-catch";
import type { Message } from "../chat";

export function initRealtime() {
    const room = document.querySelector<HTMLElement>("[data-js-realtime]");
    const clientKey = room?.dataset.jsClientKey;
    const list = room?.querySelector("ol");
    const status = room?.querySelector("output");
    const form = room?.querySelector("form");
    const input = form?.querySelector("input");
    const button = form?.querySelector("button");
    const alert = room?.querySelector("p[role=alert]");
    if (!room || !clientKey || !list || !status) return;
    if (!form || !input || !button || !alert) return;

    const transport = room.dataset.jsRealtime;
    let session: AbortController;
    let socket: WebSocket | undefined;
    let connected = false;

    const connect = () => {
        session = new AbortController();
        const { signal } = session;
        const receive = (messages: Message[]) => {
            if (signal.aborted) return;
            renderMessages(list, messages);
            if (!connected) status.textContent = "Connected";
            connected = true;
            button.disabled = input.readOnly;
        };
        const disconnected = () => {
            connected = false;
            status.textContent = "Reconnecting…";
            button.disabled = true;
        };

        const receiveSnapshot = (event: MessageEvent) => {
            const { data, error } = tryCatchSync(() => JSON.parse(event.data));
            if (error || !Array.isArray(data)) {
                alert.textContent = "Unexpected response from the server.";
                return;
            }
            receive(data);
        };

        if (transport === "polling") {
            startPolling(signal, receive, disconnected);
        } else if (transport === "sse") {
            const events = new EventSource("/api/realtime/events");
            events.onmessage = receiveSnapshot;
            events.onerror = () => {
                if (signal.aborted) return;
                disconnected();
                // EventSource retries interrupted streams itself, but not a failed HTTP response.
                if (events.readyState === EventSource.CLOSED) retry();
            };
            signal.addEventListener("abort", () => events.close());
        } else if (transport === "websocket") {
            const url = new URL("/api/realtime/websocket", location.href);
            url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
            const connection = new WebSocket(url);
            socket = connection;
            connection.onmessage = receiveSnapshot;
            connection.onclose = () => {
                if (signal.aborted) return;
                disconnected();
                retry();
            };
            signal.addEventListener("abort", () => connection.close());
        }

        function retry() {
            const timer = window.setTimeout(connect, 3000);
            signal.addEventListener("abort", () => clearTimeout(timer));
        }
    };

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (button.disabled) return;
        const text = input.value.trim();
        if (!text) {
            alert.textContent = "Enter a message.";
            return;
        }

        const body = JSON.stringify({ clientKey, text });
        alert.textContent = "";
        if (transport === "websocket") {
            const connection = socket;
            if (connection?.readyState !== WebSocket.OPEN) {
                alert.textContent = "Wait for the connection and try again.";
                return;
            }
            const { error } = tryCatchSync(() => connection.send(body));
            if (error) {
                alert.textContent = "Could not send the message.";
                return;
            }
        } else {
            input.readOnly = true;
            button.disabled = true;
            const { data: response, error } = await tryCatchAsync(() =>
                fetch("/api/realtime/messages", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body,
                    signal: AbortSignal.any([
                        session.signal,
                        AbortSignal.timeout(10000),
                    ]),
                }),
            );
            input.readOnly = false;
            button.disabled = !connected;
            if (error || !response.ok) {
                alert.textContent =
                    "Could not confirm your message. Check the room before trying again.";
                return;
            }
        }
        input.value = "";
        input.focus();
    });

    connect();
    window.addEventListener("pagehide", () => {
        session.abort();
        connected = false;
        button.disabled = true;
        status.textContent = "Connecting…";
    });
    window.addEventListener("pageshow", (event) => {
        if (!event.persisted) return;
        connect();
    });
}

function startPolling(
    signal: AbortSignal,
    receive: (messages: Message[]) => void,
    disconnected: () => void,
) {
    let timer = window.setTimeout(pollAsync, 0);
    signal.addEventListener("abort", () => clearTimeout(timer));

    async function pollAsync() {
        const { data, error } = await tryCatchAsync(async () => {
            const response = await fetch("/api/realtime/messages", {
                signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
            });
            if (!response.ok) return null;
            return response.json();
        });
        if (signal.aborted) return;
        if (error || !Array.isArray(data)) disconnected();
        else receive(data);

        timer = window.setTimeout(pollAsync, 3000);
    }
}

function renderMessages(list: HTMLOListElement, messages: Message[]) {
    const atBottom =
        list.scrollHeight - list.scrollTop - list.clientHeight <= 1;
    const messageIds = new Set(messages.map((message) => message.id));
    for (const row of Array.from(list.children)) {
        if (!messageIds.has(row.id)) row.remove();
    }

    for (const message of messages) {
        if (document.getElementById(message.id)) continue;

        const row = document.createElement("li");
        row.id = message.id;
        row.className = "wrap-anywhere";
        const time = document.createElement("time");
        time.className = "text-sm tabular-nums";
        time.dateTime = message.sentAt;
        time.textContent = new Date(message.sentAt).toLocaleTimeString([], {
            hourCycle: "h23",
        });
        const author = document.createElement("strong");
        author.textContent = message.author;
        row.append(time, " ", author, ": ", message.text);
        list.append(row);
    }
    if (atBottom) list.scrollTop = list.scrollHeight;
}
