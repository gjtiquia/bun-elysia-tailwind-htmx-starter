import { Elysia } from "elysia";
import type { Services } from "../router";
import * as account from "./account";
import * as signIn from "./sign-in";
import * as home from "./index";
import * as counter from "./counter";
import * as images from "./images";
import realtime from "./realtime/_router";
import prefetch from "./prefetch/_router";

export default function router(services: Services) {
    return new Elysia()
        .get("/", () => home.GET())
        .get("/counter", () => counter.GET(services))
        .get("/images", () => images.GET(services))
        .get("/account", ({ request }) => account.GET(request, services))
        .get("/sign-in", ({ request }) => signIn.GET(request, services))
        .use(prefetch(services))
        .use(realtime());
}
