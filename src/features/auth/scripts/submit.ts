import { tryCatchAsync } from "../../../lib/try-catch";

// Better Auth returns HTTP errors as values, but a dropped connection can still reject.
export async function submitAsync<T>(
    root: HTMLElement,
    action: () => Promise<{
        data: T;
        error: { status: number; code?: string } | null;
    }>,
    failureMessage: string,
    unavailableMessage = "Service unavailable. Please try again.",
) {
    if (root.ariaBusy === "true") return null;
    const alert = root.querySelector<HTMLElement>('[role="alert"]')!;
    const buttons = root.querySelectorAll<HTMLButtonElement>("button:enabled");
    // A nested form can finish its own request and re-enable buttons during an account action.
    const pendingForms = root.querySelectorAll<HTMLFormElement>(
        'form[aria-busy="true"]:not([inert])',
    );
    alert.textContent = "";
    root.ariaBusy = "true";
    for (const button of buttons) button.disabled = true;
    for (const form of pendingForms) form.inert = true;

    const { data: response, error } = await tryCatchAsync(action);
    root.ariaBusy = "false";
    for (const button of buttons) button.disabled = false;
    for (const form of pendingForms) form.inert = false;

    if (error) {
        alert.textContent = "Check your connection and try again.";
        return null;
    }

    if (response.error) {
        const { status, code } = response.error;
        if (code === "SESSION_CHANGED") {
            location.reload();
            return null;
        }
        if (code === "INVALID_EMAIL")
            alert.textContent = "Enter a valid email address.";
        else if (status === 429)
            alert.textContent =
                "Too many requests. Please wait a minute and try again.";
        else if (
            status === 401 ||
            code === "SESSION_EXPIRED" ||
            code === "SESSION_NOT_FRESH"
        )
            alert.textContent = "Sign out and sign in again to continue.";
        else if (status >= 500) alert.textContent = unavailableMessage;
        else alert.textContent = failureMessage;
        return null;
    }

    return response.data;
}
