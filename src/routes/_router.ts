import { Elysia } from "elysia";
import type { Database } from "../db";
import * as home from "./index";
import * as counter from "./counter";
import * as images from "./images";

export default function router(db: Database) {
    return new Elysia()
        .get("/", () => home.GET())
        .get("/counter", () => counter.GET(db))
        .get("/images", () => images.GET(db));
}
