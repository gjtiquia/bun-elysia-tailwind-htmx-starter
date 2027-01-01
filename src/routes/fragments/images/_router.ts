import { Elysia, t } from "elysia";
import type { Services } from "../../../router";
import * as upload from "./upload";

export default function router(services: Services) {
    return new Elysia({ prefix: "/images" }).post(
        "/upload",
        ({ body }) => upload.POST(services, body),
        {
            body: t.Object({
                image: t.File(),
            }),
            error({ code }) {
                if (code !== "VALIDATION" && code !== "PARSE") return;

                return upload.renderValidationError();
            },
        },
    );
}
