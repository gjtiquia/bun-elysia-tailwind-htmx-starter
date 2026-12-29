import { Elysia } from "elysia";
import type { Database } from "../../../db";
import * as count from "./count";

export default function router(db: Database) {
    return new Elysia({ prefix: "/prefetch" }).get("/count", () =>
        count.GET(db),
    );
}
