import { createAuthClient } from "better-auth/client";
import { emailOTPClient } from "better-auth/client/plugins";

// A second tab can change the cookie while this page still shows the previous account.
const sessionId =
    document.querySelector<HTMLElement>("[data-js-account]")?.dataset.sessionId;

export const authClient = createAuthClient({
    fetchOptions: {
        headers: sessionId ? { "x-account-session": sessionId } : {},
    },
    plugins: [emailOTPClient()],
});
