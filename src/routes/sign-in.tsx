import { Html } from "@elysia/html";
import type { Auth } from "../features/auth/service";
import { getSessionAsync } from "../features/auth/session";
import { logger } from "../lib/logger";
import { SignInPage } from "../pages/SignInPage";

export async function GET(auth: Auth, request: Request) {
    const { data, error } = await getSessionAsync(auth, request);
    if (error) {
        logger.error("Could not read session");
        return new Response("Sign-in unavailable", {
            status: 503,
            headers: { "cache-control": "no-store" },
        });
    }
    const { session, headers } = data;
    if (session) {
        headers.set("location", "/account");
        return new Response(null, { status: 303, headers });
    }

    headers.set("content-type", "text/html; charset=utf-8");
    const page = <SignInPage />;
    return new Response(String(page), { headers });
}
