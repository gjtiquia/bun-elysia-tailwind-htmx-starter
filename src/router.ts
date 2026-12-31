import { html } from "@elysia/html";
import { staticPlugin } from "@elysia/static";
import {
    Elysia,
    ElysiaCustomStatusResponse,
    InvalidCookieSignature,
    InvalidFileType,
    NotFoundError,
    ParseError,
    ValidationError,
} from "elysia";
import type { Database } from "./db";
import { logger } from "./lib/logger";
import type { Storage } from "./lib/bun-storage";
import type { Auth } from "./features/auth/service";
import type { Chat } from "./features/realtime/chat";
import pages from "./routes/_router";
import api from "./routes/api/_router";
import fragments from "./routes/fragments/_router";

export default function router(
    db: Database,
    storage: Storage,
    auth: Auth,
    chat: Chat,
    environment: string | undefined,
) {
    const app = new Elysia();
    if (environment === "development") {
        // @elysia/static 1.4.11 keeps the old ETag and file size across watcher rebuilds, even at maxAge: 0.
        for (const name of ["index.js", "styles.css"]) {
            app.get(
                `/public/${name}`,
                () =>
                    new Response(Bun.file(`src/frontend/public/${name}`), {
                        headers: { "cache-control": "no-store" },
                    }),
            );
        }
    }

    return (
        app
            .onError(({ error, request, route, status }) => {
                // Leave expected HTTP errors to Elysia and route-specific retry forms.
                if (
                    error instanceof NotFoundError ||
                    error instanceof ParseError ||
                    error instanceof InvalidCookieSignature ||
                    error instanceof InvalidFileType ||
                    (error instanceof ValidationError &&
                        error.type !== "response")
                ) {
                    return;
                }

                const code =
                    error instanceof ElysiaCustomStatusResponse
                        ? error.code
                        : 500;
                if (code < 500) return;

                logger.error(
                    `${request.method} ${route ?? "(unmatched)"}`,
                    error,
                );

                // Only local development gets Elysia's detailed error response.
                if (environment === "development") return;
                return status(code, "Internal Server Error");
            })
            .use(
                // used for serving index.js, styles.css, htmx.min.js
                // docs: https://elysiajs.com/plugins/static.html
                staticPlugin({
                    assets: "src/frontend/public",
                    prefix: "/public",
                    alwaysStatic: environment === "production",
                    maxAge: environment === "production" ? 86400 : 0,
                }),
            )
            // docs: https://elysiajs.com/plugins/html.html
            .use(html())
            .use(pages(db, auth))
            .use(api(db, storage, auth, chat))
            .use(fragments(db, storage))
    );
}
