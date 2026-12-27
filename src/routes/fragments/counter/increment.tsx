import { Html } from "@elysia/html";
import type { Database } from "../../../db";
import { CounterValue } from "../../../features/counter/components/Counter";
import { incrementCountAsync } from "../../../features/counter/service";

export async function POST(db: Database) {
    const count = await incrementCountAsync(db);
    return <CounterValue count={count} />;
}
