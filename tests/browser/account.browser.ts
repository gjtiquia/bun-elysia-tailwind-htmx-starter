import {
    test,
    expect,
    type Page,
    type APIRequestContext,
} from "@playwright/test";

test("sign in with the emailed code and sign out", async ({
    page,
    request,
}) => {
    const email = `alice-${crypto.randomUUID()}@example.test`;
    const mailboxUrl = process.env.TEST_MAILBOX;
    await page.goto("/");
    await page.getByRole("link", { name: "Account" }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    const heading = await page
        .getByRole("heading", { name: "Sign in" })
        .evaluateHandle((element) => element);
    await page.getByLabel("Email address").fill(email);
    await page.getByRole("button", { name: "Send code" }).click();
    const code = page.getByLabel("Sign-in code");
    await expect(code).toBeVisible();
    await expect(page).toHaveURL("/sign-in");
    expect(await heading.evaluate((element) => element.isConnected)).toBe(true);

    const outbox = await request.get(
        `${mailboxUrl}/__admin/outbox?to=${email}`,
    );
    const { messages } = await outbox.json();
    expect(messages).toHaveLength(1);
    const otp = messages[0].text.match(/\b\d{6}\b/)[0];
    expect(messages[0].html).toContain(`<strong>${otp}</strong>`);

    const signIn = page.getByRole("button", { name: "Sign in", exact: true });
    await code.fill(otp === "000000" ? "111111" : "000000");
    const rejected = page.waitForResponse("**/api/auth/sign-in/email-otp");
    await signIn.click();
    expect((await rejected).status()).toBe(400);
    await expect(page.getByRole("alert")).toContainText(
        "Invalid or expired code",
    );
    await expect(code).toHaveValue("");
    await expect(page).toHaveURL("/sign-in");
    expect(await heading.evaluate((element) => element.isConnected)).toBe(true);

    await code.fill(otp);
    await signIn.click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByText(`Signed in as: ${email}`)).toBeVisible();
    const cookies = await page.context().cookies();
    expect(cookies.map((cookie) => cookie.name)).toEqual([
        "better-auth.session_token",
    ]);
    expect(cookies[0]).toMatchObject({
        httpOnly: true,
        sameSite: "Lax",
        path: "/",
    });
    const listing = await holdAuthRequestAsync(page, "list-sessions");
    await page.goto("/sign-in");
    await expect(page).toHaveURL("/account");
    await listing.ready;
    await expect(
        page.getByRole("button", { name: "Sign out other sessions" }),
    ).toBeDisabled();
    await expect(
        page.getByRole("button", { name: "Delete account" }),
    ).toBeDisabled();
    const session = await page.request.get("/api/auth/get-session");
    expect((await session.json()).user.email).toBe(email);
    // A form finishing during sign-out must not make more account actions available.
    const delivery = await holdAuthRequestAsync(
        page,
        "email-otp/send-verification-otp",
    );
    await page.getByLabel("New email address").fill("draft@example.test");
    await page
        .getByRole("button", { name: "Send code to current email" })
        .click();
    await delivery.ready;
    const logout = await holdAuthRequestAsync(page, "sign-out");
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await logout.ready;
    delivery.release();
    const form = page.locator("form");
    await expect(form).toHaveAttribute("aria-busy", "false");
    await expect(form).toHaveJSProperty("inert", true);
    logout.release();
    await expect(page).toHaveURL(/\/sign-in$/);
    listing.release();

    expect(
        await (await page.request.get("/api/auth/get-session")).json(),
    ).toBeNull();
});

test("resend resets the code without leaving the sign-in page", async ({
    page,
    request,
}) => {
    await page.setViewportSize({ width: 320, height: 680 });
    const email = `retry-${crypto.randomUUID()}@example.test`;
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill(email);
    const send = page.getByRole("button", { name: "Send code", exact: true });
    await page.route(
        "**/api/auth/email-otp/send-verification-otp",
        (route) => route.abort(),
        {
            times: 1,
        },
    );
    await send.click();
    await expect(page.getByRole("alert")).toContainText(
        "Check your connection",
    );
    await expect(page.getByLabel("Email address")).toHaveValue(email);
    await expect(send).toBeEnabled();
    await send.click();
    const code = page.getByLabel("Sign-in code");
    await code.fill("123");
    const resend = page.getByRole("button", { name: "Resend code" });
    await failNextSendAsync(request);
    await resend.click();
    await expect(page.getByRole("alert")).toContainText("Request another code");
    await expect(code).toHaveValue("123");
    await expect(resend).toBeEnabled();
    await resend.click();
    await expect(code).toHaveValue("");
    await expect(page).toHaveURL("/sign-in");
    const outbox = await request.get(
        `${process.env.TEST_MAILBOX}/__admin/outbox?to=${email}`,
    );
    expect((await outbox.json()).messages).toHaveLength(2);
    await page.getByRole("link", { name: "Use another email" }).click();
    await expect(page.getByLabel("Email address")).toHaveValue("");
    await expect(send).toBeEnabled();
});

test("verify both inboxes, then cancel or confirm account deletion on mobile", async ({
    page,
    request,
}) => {
    await page.setViewportSize({ width: 320, height: 680 });
    const currentEmail = `mobile-${crypto.randomUUID()}@example.test`;
    const newEmail = `changed-${crypto.randomUUID()}@example.test`;
    await signInAsync(page, request, currentEmail);
    await expect(
        page.getByText("Current session", { exact: false }),
    ).toBeVisible();
    const { user, session } = await (
        await page.request.get("/api/auth/get-session")
    ).json();
    const staleTab = await page.context().newPage();
    await staleTab.goto("/account");
    await expect(staleTab.getByText(/Current session/)).toBeVisible();
    const address = page.getByLabel("New email address");
    await address.fill("draft@example.test");
    const currentDelivery = await holdAuthRequestAsync(
        page,
        "email-otp/send-verification-otp",
    );
    await page
        .getByRole("button", { name: "Send code to current email" })
        .click();
    await currentDelivery.ready;
    await address.fill(newEmail);
    currentDelivery.release();
    const currentCodeInput = page.getByLabel("Current email code");
    await expect(currentCodeInput).toBeVisible();
    await expect(address).toHaveValue(newEmail);
    await currentCodeInput.fill(await readCodeAsync(request, currentEmail));
    const destinationDelivery = await holdAuthRequestAsync(
        page,
        "email-otp/request-email-change",
    );
    await page.getByRole("button", { name: "Send code to new email" }).click();
    await destinationDelivery.ready;
    await expect(address).not.toBeEditable();
    destinationDelivery.release();
    const newCodeInput = page.getByLabel("New email code");
    await expect(newCodeInput).toBeVisible();
    await expect(address).not.toBeEditable();
    await newCodeInput.fill(await readCodeAsync(request, newEmail));
    await page.getByRole("button", { name: "Confirm email change" }).click();
    await expect(page.getByText(`Signed in as: ${newEmail}`)).toBeVisible();
    const updated = await (
        await page.request.get("/api/auth/get-session")
    ).json();
    expect(updated.user).toMatchObject({ email: newEmail, id: user.id });
    expect(updated.session.id).toBe(session.id);

    await test.step("the old tab reloads instead of asking for a code that won't arrive", async () => {
        await expect(
            staleTab.getByText(`Signed in as: ${currentEmail}`),
        ).toBeVisible();
        await staleTab
            .getByLabel("New email address")
            .fill("next@example.test");
        const verification = staleTab.waitForResponse(
            "**/api/auth/email-otp/send-verification-otp",
        );
        await staleTab
            .getByRole("button", { name: "Send code to current email" })
            .click();
        expect((await verification).status()).toBe(409);
        await expect(
            staleTab.getByText(`Signed in as: ${newEmail}`),
        ).toBeVisible();
        await expect(staleTab.getByLabel("Current email code")).toBeHidden();
        const outbox = await request.get(
            `${process.env.TEST_MAILBOX}/__admin/outbox?to=${currentEmail}`,
        );
        expect((await outbox.json()).messages).toHaveLength(2);
        await staleTab.close();
    });
    expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);

    const remove = page.getByRole("button", { name: "Delete account" });
    page.once("dialog", (dialog) => dialog.dismiss());
    await remove.click();
    await expect(page).toHaveURL("/account");
    page.once("dialog", (dialog) => dialog.accept());
    await remove.click();
    await expect(page).toHaveURL("/sign-in");
    await signInAsync(page, request, newEmail);
    expect(
        (await (await page.request.get("/api/auth/get-session")).json()).user
            .id,
    ).not.toBe(user.id);
});

test("session controls revoke other browsers without replacing the current row or losing edits", async ({
    page,
    browser,
    request,
}) => {
    const email = `sessions-${crypto.randomUUID()}@example.test`;
    const tablet = await browser.newPage({ userAgent: "Tablet browser" });
    const phone = await browser.newPage({ userAgent: "Phone browser" });
    try {
        await signInAsync(tablet, request, email);
        await signInAsync(phone, request, email);
        await signInAsync(page, request, email);
        const rows = page
            .getByRole("listitem")
            .filter({ hasText: /browser|Current session/ });
        await expect(rows).toHaveCount(3);
        const tabletRow = rows.filter({ hasText: "Tablet browser" });
        await tabletRow.locator("summary").click();
        await expect(tabletRow).toContainText("Tablet browser");
        const currentRow = await rows
            .filter({ hasText: "Current session" })
            .evaluateHandle((element) => element);
        const edit = page.getByLabel("New email address");
        await edit.fill("unsaved@example.test");
        await tabletRow.getByRole("button").click();
        await expect(rows).toHaveCount(2);
        await tablet.reload();
        await expect(tablet).toHaveURL("/sign-in");
        await phone.reload();
        await expect(phone).toHaveURL("/account");
        await page
            .getByRole("button", { name: "Sign out other sessions" })
            .click();
        await expect(rows).toHaveCount(1);
        expect(
            await currentRow.evaluate((element) => element.isConnected),
        ).toBe(true);
        await expect(edit).toHaveValue("unsaved@example.test");
        await phone.reload();
        await expect(phone).toHaveURL("/sign-in");
        await signInAsync(phone, request, email);
        await page
            .getByRole("button", { name: "Sign out of all devices" })
            .click();
        await expect(page).toHaveURL("/sign-in");
        expect(await page.context().cookies()).toHaveLength(0);
        await phone.reload();
        await expect(phone).toHaveURL("/sign-in");
    } finally {
        await phone.close();
        await tablet.close();
    }
});

test("a stale account tab cannot delete a different user's account", async ({
    page,
    request,
    context,
}) => {
    await signInAsync(
        page,
        request,
        `first-${crypto.randomUUID()}@example.test`,
    );
    const other = await context.newPage();
    await other.goto("/account");
    await other.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(other).toHaveURL("/sign-in");
    const otherEmail = `next-${crypto.randomUUID()}@example.test`;
    await signInAsync(other, request, otherEmail);

    page.once("dialog", (dialog) => dialog.accept());
    const result = page.waitForResponse("**/api/auth/delete-user");
    await page.getByRole("button", { name: "Delete account" }).click();
    expect((await result).status()).toBe(409);
    await expect(page.getByText(`Signed in as: ${otherEmail}`)).toBeVisible();
    await other.reload();
    await expect(other).toHaveURL("/account");
});

test("email change distinguishes an invalid address from a consumed verification code", async ({
    page,
    request,
}) => {
    const currentEmail = `current-${crypto.randomUUID()}@example.test`;
    await signInAsync(page, request, currentEmail);
    const address = page.getByLabel("New email address");
    await address.fill("invalid@example");
    await page
        .getByRole("button", { name: "Send code to current email" })
        .click();
    const code = page.getByLabel("Current email code");
    await expect(code).toBeVisible();
    await code.fill(await readCodeAsync(request, currentEmail));
    const send = page.getByRole("button", { name: "Send code to new email" });
    const alert = page.locator("form").getByRole("alert");
    await address.fill(currentEmail);
    await send.click();
    await expect(alert).toContainText("different address");
    await address.fill("invalid@example");
    await send.click();
    await expect(alert).toContainText("valid email address");
    await address.fill(`next-${crypto.randomUUID()}@example.test`);
    await failNextSendAsync(request);
    const delivery = await holdAuthRequestAsync(
        page,
        "email-otp/request-email-change",
    );
    await send.click();
    await delivery.ready;
    await expect(address).not.toBeEditable();
    delivery.release();
    await expect(alert).toContainText("Start over");
    await expect(address).toBeEditable();
    await page.getByRole("link", { name: "Start over" }).click();
    await expect(
        page.getByRole("button", { name: "Send code to current email" }),
    ).toBeEnabled();
});

async function holdAuthRequestAsync(page: Page, endpoint: string) {
    const ready = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    page.once("close", () => release.resolve());
    // Keep interception active while several requests are paused. A one-shot route can release them early.
    await page.route(`**/api/auth/${endpoint}`, async (route) => {
        ready.resolve();
        await release.promise;
        await route.continue();
    });
    return { ready: ready.promise, release: release.resolve };
}

async function failNextSendAsync(request: APIRequestContext) {
    const fault = await request.post(
        `${process.env.TEST_MAILBOX}/__admin/faults`,
        {
            data: { preset: "send_500", count: 1 },
        },
    );
    expect(fault.ok()).toBe(true);
}

async function signInAsync(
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

async function readCodeAsync(request: APIRequestContext, email: string) {
    const outbox = await request.get(
        `${process.env.TEST_MAILBOX}/__admin/outbox?to=${email}`,
    );
    const { messages } = await outbox.json();
    const message = messages.at(-1);
    const otp = message.text.match(/\b\d{6}\b/)[0];
    expect(message.html).toContain(`<strong>${otp}</strong>`);
    return otp;
}
