import { Html } from "@elysia/html";
import type { Services } from "../router";
import { getSessionAsync } from "../features/auth/session";
import { logger } from "../lib/logger";
import { BaseLayout } from "../frontend/layouts/BaseLayout";

export async function GET(request: Request, services: Services) {
    const { data, error } = await getSessionAsync(services.auth, request);
    if (error) {
        logger.error("Could not read session");
        return new Response("Account unavailable", {
            status: 503,
            headers: { "cache-control": "no-store" },
        });
    }
    const { session, headers } = data;
    if (!session) {
        headers.set("location", "/sign-in");
        return new Response(null, { status: 303, headers });
    }

    headers.set("content-type", "text/html; charset=utf-8");
    const page = (
        <AccountPage
            email={session.user.email}
            sessionId={session.session.id}
            userUpdatedAt={session.user.updatedAt.toISOString()}
        />
    );
    return new Response(String(page), { headers });
}

function AccountPage({
    email,
    sessionId,
    userUpdatedAt,
}: {
    email: string;
    sessionId: string;
    userUpdatedAt: string;
}) {
    return (
        <BaseLayout title="Starter - Account">
            <main
                data-js-account=""
                data-session-id={Bun.escapeHTML(sessionId)}
                data-user-updated-at={userUpdatedAt}
                class="flex flex-col items-start gap-4 p-4"
            >
                <h1 class="font-bold">Account</h1>
                <p class="wrap-anywhere">
                    Signed in as:{" "}
                    <span id="current-email">{Bun.escapeHTML(email)}</span>
                </p>
                <noscript>Enable JavaScript to manage your account.</noscript>
                <button id="sign-out" class="border px-2 py-1">
                    Sign out
                </button>
                <p role="alert"></p>

                <h2 class="font-bold">Active sessions</h2>
                <div id="session-list" class="w-full">
                    <ul id="sessions" class="flex flex-col gap-2"></ul>
                    <p role="alert"></p>
                </div>
                <button id="sign-out-others" class="border px-2 py-1" disabled>
                    Sign out other sessions
                </button>
                <button id="sign-out-all" class="border px-2 py-1" disabled>
                    Sign out of all devices
                </button>

                <h2 class="font-bold">Change email</h2>
                <form
                    data-js-change-email=""
                    method="post"
                    class="flex w-full flex-col items-start gap-2"
                >
                    <label for="new-email">New email address</label>
                    <input
                        id="new-email"
                        type="email"
                        autocomplete="email"
                        class="w-full max-w-sm border px-2 py-1"
                        required
                    />
                    <label id="code-label" for="email-code" hidden></label>
                    <input
                        id="email-code"
                        type="text"
                        inputmode="numeric"
                        autocomplete="one-time-code"
                        pattern="[0-9]{6}"
                        maxlength={6}
                        class="w-full max-w-sm border px-2 py-1"
                        disabled
                        hidden
                        required
                    />
                    <p id="change-help">
                        Verify your current address first, then your new
                        address.
                    </p>
                    <button type="submit" class="border px-2 py-1" disabled>
                        Send code to current email
                    </button>
                    <a id="restart" class="underline" href="/account" hidden>
                        Start over
                    </a>
                    <p role="alert"></p>
                </form>

                <h2 class="font-bold">Delete account</h2>
                <p>
                    This permanently deletes your account and signs you out
                    everywhere.
                </p>
                <button id="delete-account" class="border px-2 py-1" disabled>
                    Delete account
                </button>
            </main>
        </BaseLayout>
    );
}
