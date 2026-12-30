import { Html } from "@elysia/html";
import { PrefetchLayout } from "../../features/prefetch/layouts/PrefetchLayout";

export function GET() {
    return new Response(String(<StaticPage />), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "private, max-age=60",
        },
    });
}

function StaticPage() {
    return (
        <PrefetchLayout current="Static">
            <p>
                This page is the same for everyone. Your browser can reuse it
                for one minute.
            </p>
            <p>
                Hover over “Next: Counter” before clicking. Your browser may
                fetch that page early without reading the count.
            </p>
        </PrefetchLayout>
    );
}
