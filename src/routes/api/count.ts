import type { Database } from "../../db";
import { readCountAsync } from "../../features/counter/service";

export async function GET(db: Database) {
    const count = await readCountAsync(db);
    return { count };
}
