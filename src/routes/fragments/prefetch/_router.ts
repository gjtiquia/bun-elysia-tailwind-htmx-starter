import { Elysia } from "elysia";
import type { Services } from "../../../router";
import * as count from "./count";

export default function router(services: Services) {
    return new Elysia({ prefix: "/prefetch" }).get("/count", () =>
        count.GET(services),
    );
}
