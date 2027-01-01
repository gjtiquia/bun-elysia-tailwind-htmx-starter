import { Elysia } from "elysia";
import type { Services } from "../../../router";
import { getSessionAsync } from "../../../features/auth/session";
import { tryCatchAsync } from "../../../lib/try-catch";
import { logger } from "../../../lib/logger";

export default function router(services: Services) {
    const { auth } = services;
    const origins = auth.options.trustedOrigins ?? [auth.options.baseURL];
    return new Elysia({ prefix: "/auth" }).mount(async (request) => {
        // Require an exact browser origin even before the first cookie exists.
        if (
            request.method === "POST" &&
            !origins.includes(request.headers.get("origin") ?? "")
        ) {
            return Response.json(
                { message: "Invalid origin" },
                { status: 403 },
            );
        }

        // A stale page must not act on a different login or stale user details.
        // Only the cookie authenticates the request.
        const displayedSessionId = request.headers.get("x-account-session");
        const displayedUserUpdatedAt = request.headers.get(
            "x-account-user-updated-at",
        );
        if (displayedSessionId) {
            const { data, error } = await tryCatchAsync(() =>
                auth.api.getSession({
                    headers: request.headers,
                    query: { disableRefresh: true },
                }),
            );
            if (error) return reportAuthFailure("Could not read session");
            if (
                data?.session.id !== displayedSessionId ||
                (displayedUserUpdatedAt !== null &&
                    data.user.updatedAt.toISOString() !==
                        displayedUserUpdatedAt)
            ) {
                return Response.json(
                    { code: "SESSION_CHANGED" },
                    { status: 409 },
                );
            }
        }

        const response = await auth.handler(request);
        if (response.status >= 500)
            return reportAuthFailure("Authentication request failed");

        // Better Auth 1.7.6 can clear the cookie even when deleting the session failed.
        if (
            response.ok &&
            new URL(request.url).pathname.endsWith(auth.api.signOut.path)
        ) {
            const { data, error } = await getSessionAsync(auth, request);
            if (error || data.session)
                return reportAuthFailure(
                    "Could not confirm session revocation",
                );
        }

        response.headers.set("cache-control", "no-store");
        return response;
    });
}

function reportAuthFailure(message: string) {
    logger.error(message);
    return Response.json(
        { message: "Authentication unavailable" },
        {
            status: 503,
            headers: { "cache-control": "no-store" },
        },
    );
}
