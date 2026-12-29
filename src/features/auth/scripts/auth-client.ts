import { createAuthClient } from "better-auth/client";
import { emailOTPClient } from "better-auth/client/plugins";

// Another tab can replace the login or update the user this page displays.
const account = document.querySelector<HTMLElement>("[data-js-account]");
const sessionId = account?.dataset.sessionId;
const userUpdatedAt = account?.dataset.userUpdatedAt;

export const authClient = createAuthClient({
    fetchOptions: {
        headers: {
            ...(sessionId && { "x-account-session": sessionId }),
            ...(userUpdatedAt && {
                "x-account-user-updated-at": userUpdatedAt,
            }),
        },
    },
    plugins: [emailOTPClient()],
});
