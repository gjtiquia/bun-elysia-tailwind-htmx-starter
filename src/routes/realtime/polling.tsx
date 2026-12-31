import { Html } from "@elysia/html";
import { RealtimeLayout } from "../../features/realtime/layouts/RealtimeLayout";

export function GET() {
    return new Response(String(<PollingPage />), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}

function PollingPage() {
    return (
        <RealtimeLayout current="polling">
            <p>
                This tab checks for messages every 3 seconds and sends them by
                HTTP POST.
            </p>
        </RealtimeLayout>
    );
}
