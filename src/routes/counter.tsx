import { Html } from "@elysia/html";
import type { Database } from "../db";
import { CounterPage } from "../pages/CounterPage";

export function GET(db: Database) {
    return <CounterPage db={db} />;
}
