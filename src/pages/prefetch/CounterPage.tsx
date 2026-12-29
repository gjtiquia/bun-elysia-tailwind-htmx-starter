import { Html } from "@elysia/html";
import { PrefetchLayout } from "./PrefetchLayout";

export function CounterPage() {
    return (
        <PrefetchLayout current="Counter" refreshOnRestore>
            <p>
                The page can load ahead of time. HTMX requests the count only
                when you open it.
            </p>
            <p>
                Count:{" "}
                <span
                    data-hx-get="/fragments/prefetch/count"
                    data-hx-trigger="load"
                    {...{ "data-hx-status:5xx": "swap:none" }}
                >
                    <a href="/counter" class="underline">
                        View on the counter page
                    </a>
                </span>
            </p>
        </PrefetchLayout>
    );
}
