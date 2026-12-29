import { Html } from "@elysia/html";
import { PrefetchLayout } from "./PrefetchLayout";

export function StaticPage() {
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
