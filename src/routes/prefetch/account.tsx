import { Html } from "@elysia/html";
import type { Services } from "../../router";
import { tryCatchAsync } from "../../lib/try-catch";
import { logger } from "../../lib/logger";
import { PrefetchLayout } from "../../features/prefetch/layouts/PrefetchLayout";

export async function GET(request: Request, services: Services) {
    const { data: session, error } = await tryCatchAsync(() =>
        services.auth.api.getSession({
            headers: request.headers,
            query: { disableRefresh: true },
        }),
    );
    if (error) {
        logger.error("Could not read session");
        return new Response("Account unavailable", {
            status: 503,
            headers: { "cache-control": "no-store" },
        });
    }

    const page = <AccountPage isSignedIn={!!session} />;
    return new Response(String(page), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}

function AccountPage({ isSignedIn }: { isSignedIn: boolean }) {
    return (
        <PrefetchLayout current="Account" refreshOnRestore>
            <p>
                No prefetch here. The server checks your session on this visit
                and tells the browser not to store the response.
            </p>
            {/* History can restore this document without running a new session check. Leave identifying details on /account. */}
            <p>{isSignedIn ? "Signed in." : "Not signed in."}</p>
            <a class="underline" href="/account">
                Open account
            </a>
        </PrefetchLayout>
    );
}
