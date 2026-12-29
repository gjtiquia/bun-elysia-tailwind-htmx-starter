import { expect, type Page, type APIRequestContext } from "@playwright/test";

export async function signInAsync(
    page: Page,
    request: APIRequestContext,
    email: string,
) {
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Send code" }).click();
    const code = page.getByLabel("Sign-in code");
    await expect(code).toBeVisible();
    await code.fill(await readCodeAsync(request, email));
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL("/account");
}

export async function readCodeAsync(request: APIRequestContext, email: string) {
    const outbox = await request.get(
        `${process.env.TEST_MAILBOX}/__admin/outbox?to=${email}`,
    );
    const { messages } = await outbox.json();
    const message = messages.at(-1);
    const otp = message.text.match(/\b\d{6}\b/)[0];
    expect(message.html).toContain(`<strong>${otp}</strong>`);
    return otp;
}
