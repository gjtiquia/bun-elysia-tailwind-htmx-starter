import type { Services } from "../../router";
import { readCountAsync } from "../../features/counter/service";

export async function GET(services: Services) {
    const count = await readCountAsync(services.db);
    return { count };
}
