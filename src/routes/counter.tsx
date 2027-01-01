import { Html } from "@elysia/html";
import type { DatabaseService } from "../db";
import type { Services } from "../router";
import { Counter } from "../features/counter/components/Counter";
import { BaseLayout } from "../frontend/layouts/BaseLayout";

export function GET(services: Services) {
    return <CounterPage db={services.db} />;
}

function CounterPage({ db }: { db: DatabaseService }) {
    return (
        <BaseLayout title="Starter - Counter">
            <main class="flex flex-col gap-4 p-4">
                <h1 class="font-bold">Counter</h1>
                <Counter db={db} />
            </main>
        </BaseLayout>
    );
}
