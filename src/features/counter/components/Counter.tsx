import { Html } from "@elysia/html";
import type { DatabaseService } from "../../../db";
import { readCountAsync } from "../service";

export async function Counter({ db }: { db: DatabaseService }) {
    const count = await readCountAsync(db);
    return (
        <section class="flex flex-col gap-2">
            <div class="flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    class="border px-2 py-1"
                    data-hx-post="/fragments/counter/increment"
                    data-hx-target="#counter-count"
                    data-hx-swap="outerHTML"
                    {...{ "data-hx-status:5xx": "swap:innerHTML" }}
                >
                    Click me
                </button>
                <div>
                    HTML count: <CounterValue count={count} />
                </div>
            </div>
            <div
                class="flex flex-wrap items-center gap-3"
                data-js-fetch-count=""
            >
                <button type="button" class="border px-2 py-1">
                    Fetch JSON
                </button>
                <div>
                    JSON snapshot: <output>—</output>
                </div>
            </div>
        </section>
    );
}

export function CounterValue({ count }: { count: number }) {
    return <output id="counter-count">{count}</output>;
}
