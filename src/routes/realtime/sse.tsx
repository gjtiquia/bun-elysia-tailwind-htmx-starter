import { Html } from "@elysia/html";
import { RealtimeLayout } from "../../features/realtime/layouts/RealtimeLayout";

export function GET() {
    return new Response(String(<SsePage />), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}

function SsePage() {
    return (
        <RealtimeLayout current="sse">
            <p>
                Server-sent events stream updates to this tab. Sending a message
                takes a separate HTTP POST.
            </p>
        </RealtimeLayout>
    );
}
