import { Html } from "@elysia/html";
import type { Services } from "../../../router";
import { CounterValue } from "../../../features/counter/components/Counter";
import { readCountAsync } from "../../../features/counter/service";

export async function GET(services: Services) {
    const count = await readCountAsync(services.db);
    return new Response(String(<CounterValue count={count} />), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}
