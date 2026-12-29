import { Html } from "@elysia/html";
import { StaticPage } from "../../pages/prefetch/StaticPage";

export function GET() {
    return new Response(String(<StaticPage />), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "private, max-age=60",
        },
    });
}
