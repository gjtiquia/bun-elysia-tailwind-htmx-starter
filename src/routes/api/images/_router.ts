import { Elysia } from "elysia";
import type { Services } from "../../../router";
import * as list from "./index";
import * as health from "./health";
import * as image from "./[id]";

export default function router(services: Services) {
    return new Elysia({ prefix: "/images" })
        .get("/", () => list.GET(services))
        .get("/health", () => health.GET())
        .get("/:id", ({ params }) =>
            image.GET(services, { id: params.id, disposition: "inline" }),
        )
        .get("/:id/download", ({ params }) =>
            image.GET(services, { id: params.id, disposition: "attachment" }),
        );
}
