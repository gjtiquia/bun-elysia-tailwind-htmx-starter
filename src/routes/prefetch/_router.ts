import { Elysia } from "elysia";
import type { Database } from "../../db";
import type { Auth } from "../../features/auth/service";
import * as index from "./index";
import * as staticPage from "./static";
import * as counter from "./counter";
import * as images from "./images";
import * as account from "./account";

export default function router(db: Database, auth: Auth) {
    return new Elysia({ prefix: "/prefetch" })
        .get("/", () => index.GET())
        .get("/static", () => staticPage.GET())
        .get("/counter", () => counter.GET())
        .get("/images", () => images.GET(db))
        .get("/account", ({ request }) => account.GET(auth, request));
}
