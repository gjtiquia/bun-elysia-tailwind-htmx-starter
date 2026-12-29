import { Html } from "@elysia/html";
import { CounterPage } from "../../pages/prefetch/CounterPage";

export function GET() {
    return new Response(String(<CounterPage />), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "private, max-age=60",
        },
    });
}
