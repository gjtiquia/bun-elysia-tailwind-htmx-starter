import { authClient } from "./auth-client";
import { submitAsync } from "./submit";

export function initSignIn() {
    const root = document.querySelector<HTMLElement>("[data-js-sign-in]");
    if (!root) return;

    const emailForm = root.querySelector<HTMLFormElement>("#email-form")!;
    const codeForm = root.querySelector<HTMLFormElement>("#code-form")!;
    const address = root.querySelector<HTMLInputElement>("#email")!;
    const code = root.querySelector<HTMLInputElement>("#otp")!;
    const resend = root.querySelector<HTMLButtonElement>("#resend")!;
    emailForm.querySelector("button")!.disabled = false;
    let email = "";

    emailForm.onsubmit = async (event) => {
        event.preventDefault();
        const to = address.value;
        const sent = await sendCodeAsync(root, to);
        if (!sent) return;

        email = to;
        root.querySelector("#recipient")!.textContent = email;
        emailForm.hidden = true;
        codeForm.hidden = false;
        code.focus();
    };

    resend.onclick = async () => {
        const sent = await sendCodeAsync(root, email);
        if (!sent) return;
        code.value = "";
        code.focus();
    };

    codeForm.onsubmit = async (event) => {
        event.preventDefault();
        const otp = code.value;
        const signedIn = await submitAsync(
            root,
            () => authClient.signIn.emailOtp({ email, otp }),
            "Invalid or expired code. Try again or request a new code.",
        );
        if (!signedIn) {
            code.value = "";
            code.focus();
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
