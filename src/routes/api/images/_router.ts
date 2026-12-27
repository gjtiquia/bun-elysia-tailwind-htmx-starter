import { Elysia } from "elysia";
import type { Database } from "../../../db";
import type { Storage } from "../../../lib/bun-storage";
import * as list from "./index";
import * as health from "./health";
import * as image from "./[id]";

export default function router(db: Database, storage: Storage) {
    return new Elysia({ prefix: "/images" })
        .get("/", () => list.GET(db))
        .get("/health", () => health.GET())
        .get("/:id", ({ params }) =>
            image.GET(db, storage, params.id, "inline"),
        )
        .get("/:id/download", ({ params }) =>
            image.GET(db, storage, params.id, "attachment"),
        );
}
