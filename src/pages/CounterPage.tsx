import { Html } from "@elysia/html";
import type { Database } from "../db";
import { Counter } from "../features/counter/components/Counter";
import { BaseLayout } from "./layouts/BaseLayout";

export function CounterPage({ db }: { db: Database }) {
    return (
        <BaseLayout title="Starter - Counter">
            <main class="flex flex-col gap-4 p-4">
                <h1 class="font-bold">Counter</h1>
                <Counter db={db} />
            </main>
        </BaseLayout>
    );
}
