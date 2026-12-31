import { Html } from "@elysia/html";
import { RealtimeLayout } from "../../features/realtime/layouts/RealtimeLayout";

export function GET() {
    return new Response(String(<WebSocketPage />), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}

function WebSocketPage() {
    return (
        <RealtimeLayout current="websocket">
            <p>
                This tab sends and receives messages over the same WebSocket
                connection.
            </p>
        </RealtimeLayout>
    );
}
