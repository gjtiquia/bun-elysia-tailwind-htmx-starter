import { Elysia } from "elysia";
import type { Database } from "../../../db";
import * as increment from "./increment";

export default function router(db: Database) {
    return new Elysia({ prefix: "/counter" }).post("/increment", () =>
        increment.POST(db),
    );
}
