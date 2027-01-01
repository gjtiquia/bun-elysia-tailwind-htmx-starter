import { Elysia } from "elysia";
import type { Services } from "../../router";
import * as index from "./index";
import * as staticPage from "./static";
import * as counter from "./counter";
import * as images from "./images";
import * as account from "./account";

export default function router(services: Services) {
    return new Elysia({ prefix: "/prefetch" })
        .get("/", () => index.GET())
        .get("/static", () => staticPage.GET())
        .get("/counter", () => counter.GET())
        .get("/images", () => images.GET(services))
        .get("/account", ({ request }) => account.GET(request, services));
}
