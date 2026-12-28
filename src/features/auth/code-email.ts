export function createCodeEmail(
    to: string,
    otp: string,
    type: "sign-in" | "email-verification" | "change-email",
) {
    const title = {
        "sign-in": "Sign in",
        "email-verification": "Verify your current email",
        "change-email": "Confirm your new email",
    }[type];

    return {
        to,
        subject: `${title}: your verification code`,
        text: `${title}. Your verification code is ${otp}. It expires in 5 minutes. If you didn't request this code, you can ignore this email.`,
        html: `<h1>${title}</h1>
<p>Your verification code is:</p>
<p><strong>${Bun.escapeHTML(otp)}</strong></p>
<p>This code expires in 5 minutes.</p>
<p>If you didn't request this code, you can ignore this email.</p>`,
    };
}
