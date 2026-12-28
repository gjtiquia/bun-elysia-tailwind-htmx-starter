import { Html } from "@elysia/html";
import { BaseLayout } from "./layouts/BaseLayout";

export function AccountPage({
    email,
    sessionId,
}: {
    email: string;
    sessionId: string;
}) {
    return (
        <BaseLayout title="Starter - Account">
            <main
                data-js-account=""
                data-session-id={Bun.escapeHTML(sessionId)}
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
                <ul id="sessions" class="flex w-full flex-col gap-2"></ul>
                <button id="sign-out-others" class="border px-2 py-1">
                    Sign out other sessions
                </button>
                <button id="sign-out-all" class="border px-2 py-1">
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
                <button id="delete-account" class="border px-2 py-1">
                    Delete account
                </button>
            </main>
        </BaseLayout>
    );
}
