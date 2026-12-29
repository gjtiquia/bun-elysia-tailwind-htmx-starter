import { Html } from "@elysia/html";
import type { Database } from "../../../db";
import { CounterValue } from "../../../features/counter/components/Counter";
import { readCountAsync } from "../../../features/counter/service";

export async function GET(db: Database) {
    const count = await readCountAsync(db);
    return new Response(String(<CounterValue count={count} />), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}
