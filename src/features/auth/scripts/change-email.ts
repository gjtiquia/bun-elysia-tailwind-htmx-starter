import { authClient } from "./auth-client";
import { submitAsync } from "./submit";

export function initChangeEmail() {
    const form = document.querySelector<HTMLFormElement>(
        "[data-js-change-email]",
    );
    if (!form) return;

    const address = form.querySelector<HTMLInputElement>("#new-email")!;
    const code = form.querySelector<HTMLInputElement>("#email-code")!;
    const label = form.querySelector<HTMLLabelElement>("#code-label")!;
    const help = form.querySelector("#change-help")!;
    const button = form.querySelector("button")!;
    button.disabled = false;

    const email = document.querySelector("#current-email")!.textContent!;
    let step: "start" | "current" | "new" = "start";
    form.onsubmit = async (event) => {
        event.preventDefault();
        const newEmail = address.value.trim();
        const otp = code.value;
        if (step === "start") {
            if (newEmail.toLowerCase() === email.toLowerCase()) {
                form.querySelector('[role="alert"]')!.textContent =
                    "Enter a different address.";
                return;
            }

            const sent = await submitAsync(
                form,
                () =>
                    authClient.emailOtp.sendVerificationOtp({
                        email,
                        type: "email-verification",
                    }),
                "Could not send a verification code. Please try again.",
            );
            if (!sent) return;

            step = "current";
            address.value = newEmail;
            label.hidden = false;
            label.textContent = "Current email code";
            code.hidden = false;
            code.disabled = false;
            form.querySelector<HTMLElement>("#restart")!.hidden = false;
            help.textContent =
                "Check your current inbox. Codes expire after 5 minutes.";
            button.textContent = "Send code to new email";
            code.focus();
            return;
        }

        if (step === "current") {
            const sent = await submitAsync(
                form,
                () => authClient.emailOtp.requestEmailChange({ newEmail, otp }),
                "Check the code or start over to request another.",
                "Could not send the new code. Start over to verify your current address again.",
            );
            if (!sent) {
                code.select();
                return;
            }

            step = "new";
            address.value = newEmail;
            address.readOnly = true;
            label.textContent = "New email code";
            help.textContent =
                "Check your new inbox. If the address is already in use, no code will arrive.";
            button.textContent = "Confirm email change";
            code.value = "";
            code.focus();
            return;
        }

        const changed = await submitAsync(
            form,
            () => authClient.emailOtp.changeEmail({ newEmail, otp }),
            "Could not change email. Check the code or start over with a different address.",
        );
        if (changed) location.reload();
    };
}
