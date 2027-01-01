import { Elysia } from "elysia";
import type { Services } from "../../router";
import * as health from "./health";
import * as count from "./count";
import authRouter from "./auth/_router";
import images from "./images/_router";
import realtime from "./realtime/_router";

export default function router(services: Services) {
    return new Elysia({ prefix: "/api" })
        .get("/health", () => health.GET())
        .get("/count", () => count.GET(services))
        .use(authRouter(services))
        .use(images(services))
        .use(realtime(services));
}
