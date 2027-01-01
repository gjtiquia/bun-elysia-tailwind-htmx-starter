import { Html } from "@elysia/html";
import type { Services } from "../router";
import { getSessionAsync } from "../features/auth/session";
import { logger } from "../lib/logger";
import { BaseLayout } from "../frontend/layouts/BaseLayout";

export async function GET(request: Request, services: Services) {
    const { data, error } = await getSessionAsync(services.auth, request);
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

function SignInPage() {
    return (
        <BaseLayout title="Starter - Sign in">
            <main data-js-sign-in="" class="flex flex-col gap-4 p-4">
                <h1 class="font-bold">Sign in</h1>
                <noscript>Enable JavaScript to sign in.</noscript>
                <p role="alert"></p>
                <form
                    id="email-form"
                    method="post"
                    class="flex flex-col items-start gap-2"
                >
                    <label for="email">Email address</label>
                    <input
                        class="w-full max-w-sm border px-2 py-1"
                        id="email"
                        type="email"
                        autocomplete="email"
                        required
                    />
                    <button type="submit" class="border px-2 py-1" disabled>
                        Send code
                    </button>
                </form>
                <form
                    id="code-form"
                    method="post"
                    class="flex flex-col items-start gap-2"
                    hidden
                >
                    <p class="wrap-anywhere">
                        Enter the 6-digit code for <span id="recipient"></span>.
                    </p>
                    <p id="code-guidance">
                        Codes expire after 5 minutes. If you request another
                        code, use only the newest one.
                    </p>
                    <label for="otp">Sign-in code</label>
                    <input
                        class="w-full max-w-sm border px-2 py-1"
                        id="otp"
                        type="text"
                        inputmode="numeric"
                        autocomplete="one-time-code"
                        pattern="[0-9]{6}"
                        maxlength={6}
                        aria-describedby="code-guidance"
                        required
                    />
                    <button type="submit" class="border px-2 py-1">
                        Sign in
                    </button>
                    <button id="resend" type="button" class="border px-2 py-1">
                        Resend code
                    </button>
                    <a class="underline" href="/sign-in">
                        Use another email
                    </a>
                </form>
            </main>
        </BaseLayout>
    );
}
