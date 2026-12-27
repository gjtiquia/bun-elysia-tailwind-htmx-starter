import { Elysia, t } from "elysia";
import type { Database } from "../../../db";
import type { Storage } from "../../../lib/bun-storage";
import * as upload from "./upload";

export default function router(db: Database, storage: Storage) {
    return new Elysia({ prefix: "/images" }).post(
        "/upload",
        ({ body, set }) => upload.POST(db, storage, body.image, set),
        {
            body: t.Object({
                image: t.File(),
            }),
            error({ code }) {
                if (code !== "VALIDATION" && code !== "PARSE") return;

                return upload.validationErrorFragment();
            },
        },
    );
}
