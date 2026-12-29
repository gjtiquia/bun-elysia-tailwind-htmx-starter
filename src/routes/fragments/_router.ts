import { Elysia } from "elysia";
import type { Database } from "../../db";
import type { Storage } from "../../lib/bun-storage";
import counter from "./counter/_router";
import images from "./images/_router";
import prefetch from "./prefetch/_router";

export default function router(db: Database, storage: Storage) {
    return new Elysia({ prefix: "/fragments" })
        .use(counter(db))
        .use(images(db, storage))
        .use(prefetch(db));
}
