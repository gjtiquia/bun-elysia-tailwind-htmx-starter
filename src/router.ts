import { html } from "@elysia/html";
import { staticPlugin } from "@elysia/static";
import { Elysia } from "elysia";
import type { Database } from "./db";
import type { Storage } from "./storage";
import pages from "./routes/_router";
import api from "./routes/api/_router";
import fragments from "./routes/fragments/_router";

export default function router(db: Database, storage: Storage) {
    return (
        new Elysia()
            .use(
                // used for serving index.js, styles.css, htmx.min.js
                // docs: https://elysiajs.com/plugins/static.html
                staticPlugin({
                    assets: "src/pages/public",
                    prefix: "/public",
                    maxAge: process.env.NODE_ENV === "production" ? 86400 : 0,
                }),
            )
            // docs: https://elysiajs.com/plugins/html.html
            .use(html())
            .use(pages(db))
            .use(api(db, storage))
            .use(fragments(db, storage))
    );
}
