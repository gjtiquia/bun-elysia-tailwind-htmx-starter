import { Elysia } from "elysia";
import type { Database } from "../../db";
import type { Storage } from "../../storage";
import * as count from "./count";
import images from "./images/_router";

export default function router(db: Database, storage: Storage) {
    return new Elysia({ prefix: "/api" })
        .get("/health", () => "hello world")
        .get("/count", () => count.GET(db))
        .use(images(db, storage));
}
