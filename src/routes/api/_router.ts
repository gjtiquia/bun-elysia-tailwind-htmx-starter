import { Elysia } from "elysia";
import type { Database } from "../../db";
import type { Storage } from "../../lib/bun-storage";
import type { Auth } from "../../features/auth/service";
import * as health from "./health";
import * as count from "./count";
import authRouter from "./auth/_router";
import images from "./images/_router";

export default function router(db: Database, storage: Storage, auth: Auth) {
    return new Elysia({ prefix: "/api" })
        .get("/health", () => health.GET())
        .get("/count", () => count.GET(db))
        .use(authRouter(auth))
        .use(images(db, storage));
}
