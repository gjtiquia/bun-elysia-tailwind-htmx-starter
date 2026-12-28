import { authClient } from "./auth-client";
import { submitAsync } from "./submit";

export async function initAccountAsync() {
    const root = document.querySelector<HTMLElement>("[data-js-account]");
    if (!root) return;

    root.querySelector<HTMLButtonElement>("#sign-out")!.onclick = () =>
        signOutAsync(root);
    root.querySelector<HTMLButtonElement>("#sign-out-all")!.onclick =
        async () => {
            const revoked = await submitAsync(
                root,
                () => authClient.revokeSessions(),
                "Could not sign out everywhere.",
            );
            // The next session lookup clears the now-invalid browser cookie.
            if (revoked) location.replace("/sign-in");
        };
    root.querySelector<HTMLButtonElement>("#sign-out-others")!.onclick =
        async () => {
            const revoked = await submitAsync(
                root,
                () => authClient.revokeOtherSessions(),
                "Could not sign out other sessions.",
            );
            if (!revoked) return;
            for (const row of root.querySelectorAll("#sessions li:has(button)"))
                row.remove();
        };
    root.querySelector<HTMLButtonElement>("#delete-account")!.onclick =
        async () => {
            if (
                !confirm(
                    "Permanently delete your account and sign out everywhere? This cannot be undone.",
                )
            )
                return;
            const deleted = await submitAsync(
                root,
                () => authClient.deleteUser({}),
                "Could not delete account. Sign in again and retry.",
            );
            if (deleted) location.replace("/sign-in");
        };

    await loadSessionsAsync(root);
}

async function signOutAsync(root: HTMLElement) {
    const signedOut = await submitAsync(
        root,
        () => authClient.signOut(),
        "Could not sign out. Please try again.",
    );
    if (signedOut) location.replace("/sign-in");
}

async function loadSessionsAsync(root: HTMLElement) {
    const sessions = await submitAsync(
        root,
        () => authClient.listSessions(),
        "Could not load sessions. Reload to retry.",
    );
    if (!sessions) return;

    const list = root.querySelector("#sessions")!;
    for (const session of sessions) {
        const row = document.createElement("li");
        row.className = "flex flex-col items-start gap-1 wrap-anywhere";
        const started = new Date(session.createdAt).toLocaleString();
        const current = session.id === root.dataset.sessionId;
        const details = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = current
            ? `Current session · ${started}`
            : `Signed in · ${started}`;
        details.append(summary, session.userAgent || "Unknown browser");
        row.append(details);

        if (!current) {
            const button = document.createElement("button");
            button.className = "border px-2 py-1";
            button.textContent = "Sign out this session";
            button.onclick = async () => {
                const revoked = await submitAsync(
                    root,
                    () => authClient.revokeSession({ token: session.token }),
                    "Could not sign out this session.",
                );
                if (revoked) row.remove();
            };
            row.append(button);
        }
        list.append(row);
    }
}
