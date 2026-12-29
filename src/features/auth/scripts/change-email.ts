import { authClient } from "./auth-client";
import { submitAsync } from "./submit";

export function initChangeEmail() {
    const form = document.querySelector<HTMLFormElement>(
        "[data-js-change-email]",
    );
    if (!form) return;

    const newEmailInput = form.querySelector<HTMLInputElement>("#new-email")!;
    const codeInput = form.querySelector<HTMLInputElement>("#email-code")!;
    const label = form.querySelector<HTMLLabelElement>("#code-label")!;
    const help = form.querySelector("#change-help")!;
    const button = form.querySelector("button")!;
    button.disabled = false;

    const currentEmail = document.querySelector("#current-email")!.textContent!;
    let step: "start" | "current" | "new" = "start";
    form.onsubmit = async (event) => {
        event.preventDefault();
        if (form.ariaBusy === "true") return;
        const newEmail = newEmailInput.value.trim();
        const otp = codeInput.value;
        if (newEmail.toLowerCase() === currentEmail.toLowerCase()) {
            form.querySelector('[role="alert"]')!.textContent =
                "Enter a different address.";
            return;
        }

        if (step === "start") {
            const sendResult = await submitAsync(
                form,
                () =>
                    authClient.emailOtp.sendVerificationOtp({
                        email: currentEmail,
                        type: "email-verification",
                    }),
                "Could not send a verification code. Please try again.",
            );
            if (!sendResult) return;

            step = "current";
            label.hidden = false;
            label.textContent = "Current email code";
            codeInput.hidden = false;
            codeInput.disabled = false;
            form.querySelector<HTMLElement>("#restart")!.hidden = false;
            help.textContent =
                "Check your current inbox. Codes expire after 5 minutes.";
            button.textContent = "Send code to new email";
            codeInput.focus();
            return;
        }

        if (step === "current") {
            newEmailInput.readOnly = true;
            const requestResult = await submitAsync(
                form,
                () => authClient.emailOtp.requestEmailChange({ newEmail, otp }),
                "Check the code or start over to request another.",
                "Could not send the new code. Start over to verify your current address again.",
            );
            if (!requestResult) {
                newEmailInput.readOnly = false;
                codeInput.select();
                return;
            }

            step = "new";
            newEmailInput.value = newEmail;
            label.textContent = "New email code";
            help.textContent =
                "Check your new inbox. If the address is already in use, no code will arrive.";
            button.textContent = "Confirm email change";
            codeInput.value = "";
            codeInput.focus();
            return;
        }

        const changeResult = await submitAsync(
            form,
            () => authClient.emailOtp.changeEmail({ newEmail, otp }),
            "Could not change email. Check the code or start over with a different address.",
        );
        if (changeResult) location.reload();
    };
}
