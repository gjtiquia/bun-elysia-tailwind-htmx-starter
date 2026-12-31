import { Elysia } from "elysia";
import type { Database } from "../db";
import type { Auth } from "../features/auth/service";
import * as account from "./account";
import * as signIn from "./sign-in";
import * as home from "./index";
import * as counter from "./counter";
import * as images from "./images";
import realtime from "./realtime/_router";
import prefetch from "./prefetch/_router";

export default function router(db: Database, auth: Auth) {
    return new Elysia()
        .get("/", () => home.GET())
        .get("/counter", () => counter.GET(db))
        .get("/images", () => images.GET(db))
        .get("/account", ({ request }) => account.GET(auth, request))
        .get("/sign-in", ({ request }) => signIn.GET(auth, request))
        .use(prefetch(db, auth))
        .use(realtime());
}
