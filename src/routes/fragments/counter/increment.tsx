import { Html } from "@elysia/html";
import type { Services } from "../../../router";
import { CounterValue } from "../../../features/counter/components/Counter";
import { incrementCountAsync } from "../../../features/counter/service";

export async function POST(services: Services) {
    const count = await incrementCountAsync(services.db);
    return <CounterValue count={count} />;
}
