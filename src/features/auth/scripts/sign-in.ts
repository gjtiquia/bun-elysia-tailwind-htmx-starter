import { authClient } from "./auth-client";
import { submitAsync } from "./submit";

export function initSignIn() {
    const root = document.querySelector<HTMLElement>("[data-js-sign-in]");
    if (!root) return;

    const emailForm = root.querySelector<HTMLFormElement>("#email-form")!;
    const codeForm = root.querySelector<HTMLFormElement>("#code-form")!;
    const emailInput = root.querySelector<HTMLInputElement>("#email")!;
    const codeInput = root.querySelector<HTMLInputElement>("#otp")!;
    const resendButton = root.querySelector<HTMLButtonElement>("#resend")!;
    emailForm.querySelector("button")!.disabled = false;
    let email = "";

    emailForm.onsubmit = async (event) => {
        event.preventDefault();
        const to = emailInput.value;
        const sendResult = await sendCodeAsync(root, to);
        if (!sendResult) return;

        email = to;
        root.querySelector("#recipient")!.textContent = email;
        emailForm.hidden = true;
        codeForm.hidden = false;
        codeInput.focus();
    };

    resendButton.onclick = async () => {
        const sendResult = await sendCodeAsync(root, email);
        if (!sendResult) return;
        codeInput.value = "";
        codeInput.focus();
    };

    codeForm.onsubmit = async (event) => {
        event.preventDefault();
        const otp = codeInput.value;
        const signInResult = await submitAsync(
            root,
            () => authClient.signIn.emailOtp({ email, otp }),
            "Invalid or expired code. Try again or request a new code.",
        );
        if (!signInResult) {
            codeInput.value = "";
            codeInput.focus();
            return;
        }
        location.replace("/account");
    };
}

function sendCodeAsync(root: HTMLElement, email: string) {
    return submitAsync(
        root,
        () =>
            authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" }),
        "Could not send a code. Check the email address and try again.",
        "Could not send a code. Request another code before signing in.",
    );
}
