import { expect, onTestFinished, setSystemTime, spyOn, test } from "bun:test";
import { verificationTable } from "../../src/db/schema";
import { logger } from "../../src/lib/logger";
import { createTestAppAsync } from "../support/test-app";
import { createTestDatabaseServiceAsync } from "../support/test-database";
import { createTestDirectory } from "../support/test-directory";

const email = "alice@example.test";

const sendPath = "/api/auth/email-otp/send-verification-otp";
const verifyPath = "/api/auth/sign-in/email-otp";
const sessionPath = "/api/auth/get-session";
const sendBody = { email, type: "sign-in" };

test("anonymous and signed-in pages redirect in opposite directions", async () => {
    const { get, post, signInAsync } = await setupAsync();
    const account = await get("/account");
    expect(account.status).toBe(303);
    expect(account.headers.get("location")).toBe("/sign-in");
    const signIn = await get("/sign-in");
    expect(signIn.status).toBe(200);
    expect(await signIn.text()).toStartWith("<!doctype html>");
    expect((await get("/api/account")).status).toBe(404);
    expect(await (await get(sessionPath)).json()).toBeNull();

    const cookie = await signInAsync();
    const page = await get("/sign-in", cookie);
    expect(page.status).toBe(303);
    expect(page.headers.get("location")).toBe("/account");
    expect(page.headers.get("cache-control")).toBe("no-store");
    const signedIn = await get("/account", cookie);
    expect(signedIn.status).toBe(200);
    expect(await signedIn.text()).toStartWith("<!doctype html>");
    expect((await post("/api/auth/sign-out", {}, cookie)).status).toBe(200);
    expect((await get("/sign-in", cookie)).status).toBe(200);
});

test("returning sign-in keeps the identity; revoke one, others or all", async () => {
    const { get, post, signInAsync } = await setupAsync();
    const firstCookie = await signInAsync();
    const currentCookie = await signInAsync();
    const thirdCookie = await signInAsync();
    const getSessionAsync = async (cookie: string) =>
        (await get(sessionPath, cookie)).json();
    const firstSession = await getSessionAsync(firstCookie);
    expect(firstSession.user.email).toBe(email);
    expect(firstSession.user.id).toBeString();
    expect((await getSessionAsync(currentCookie)).user.id).toBe(
        firstSession.user.id,
    );
    expect(await getSessionAsync(firstCookie + "bad")).toBeNull();
    const list = await get("/api/auth/list-sessions", currentCookie);
    expect(list.headers.get("cache-control")).toBe("no-store");
    expect(await list.json()).toHaveLength(3);
    expect(
        (
            await post(
                "/api/auth/revoke-session",
                { token: firstSession.session.token },
                currentCookie,
            )
        ).status,
    ).toBe(200);
    expect(await getSessionAsync(firstCookie)).toBeNull();
    expect(await getSessionAsync(thirdCookie)).not.toBeNull();
    expect(
        (await post("/api/auth/revoke-other-sessions", {}, currentCookie))
            .status,
    ).toBe(200);
    expect(await getSessionAsync(thirdCookie)).toBeNull();
    expect(await getSessionAsync(currentCookie)).not.toBeNull();
    const newCookie = await signInAsync();
    expect(
        (await post("/api/auth/revoke-sessions", {}, currentCookie)).status,
    ).toBe(200);
    expect(await getSessionAsync(currentCookie)).toBeNull();
    expect(await getSessionAsync(newCookie)).toBeNull();
});

test("email change needs both inboxes, including after restarting with the same new address", async () => {
    const { get, post, signInAsync, messagesAsync } = await setupAsync();
    const cookie = await signInAsync();
    const original = await (await get(sessionPath, cookie)).json();
    const newEmail = "new@example.test";
    const request = "/api/auth/email-otp/request-email-change";
    const confirm = "/api/auth/email-otp/change-email";
    expect((await post(request, { newEmail }, cookie)).status).toBe(400);
    expect(await messagesAsync(newEmail)).toHaveLength(0);

    for (let i = 0; i < 2; i++) {
        const sent = await post(
            sendPath,
            { email, type: "email-verification" },
            cookie,
        );
        expect(sent.status).toBe(200);
        const currentOtp = (await messagesAsync())
            .at(-1)
            .text.match(/\b\d{6}\b/)[0];
        expect(
            (await post(request, { newEmail, otp: currentOtp }, cookie)).status,
        ).toBe(200);
        expect((await (await get(sessionPath, cookie)).json()).user.email).toBe(
            email,
        );
    }

    const messages = await messagesAsync(newEmail);
    expect(messages).toHaveLength(2);
    const otp = messages.at(-1).text.match(/\b\d{6}\b/)[0];
    const changed = await post(confirm, { newEmail, otp }, cookie);
    expect(changed.status).toBe(200);
    const session = await (await get(sessionPath, cookie)).json();
    expect(session.user).toMatchObject({
        id: original.user.id,
        email: newEmail,
        emailVerified: true,
    });
});

test("only a fresh session can delete the account and deletion ends every session", async () => {
    const { get, post, signInAsync } = await setupAsync();
    const oldCookie = await signInAsync();
    const { user } = await (await get(sessionPath, oldCookie)).json();
    setSystemTime(Date.now() + 25 * 60 * 60 * 1000);
    onTestFinished(() => setSystemTime());
    const path = "/api/auth/delete-user";
    const stale = await post(path, {}, oldCookie);
    expect(stale.status).toBe(400);
    expect((await stale.json()).code).toBe("SESSION_EXPIRED");
    const freshCookie = await signInAsync();
    expect((await post(path, {}, freshCookie)).status).toBe(200);
    for (const cookie of [oldCookie, freshCookie]) {
        expect(await (await get(sessionPath, cookie)).json()).toBeNull();
    }
    const newCookie = await signInAsync();
    expect((await (await get(sessionPath, newCookie)).json()).user.id).not.toBe(
        user.id,
    );
});

test("the mounted API serves no HTML error page and cannot create passwords via OTP reset", async () => {
    const { get, post, messagesAsync } = await setupAsync();
    expect((await get("/api/auth/error")).status).toBe(404);
    for (const endpoint of [
        "email-otp/request-password-reset",
        "forget-password/email-otp",
        "email-otp/reset-password",
    ]) {
        expect((await post("/api/auth/" + endpoint, { email })).status).toBe(
            404,
        );
    }
    expect(await messagesAsync()).toHaveLength(0);
});

test("development aliases on the selected port work through sign-in and sign-out", async () => {
    const origin = "http://localhost:3001";
    const trustedOrigins = [
        origin,
        "http://127.0.0.1:3001",
        "http://[::1]:3001",
        "http://192.168.1.42:3001",
        "http://100.64.12.34:3001",
    ];
    for (const requestOrigin of trustedOrigins) {
        const { post, get, signInAsync } = await setupAsync(
            false,
            requestOrigin,
            trustedOrigins,
        );
        const cookie = await signInAsync();
        expect((await get("/account", cookie)).status).toBe(200);
        for (const untrustedOrigin of [
            "http://localhost:3000",
            "http://100.64.12.35:3001",
            "http://0.0.0.0:3001",
        ]) {
            expect(
                (await post("/api/auth/sign-out", {}, cookie, untrustedOrigin))
                    .status,
            ).toBe(403);
        }
        expect((await post("/api/auth/sign-out", {}, cookie)).status).toBe(200);
    }
});

test("HTTPS sets a secure cookie, refreshes it and rejects expired sessions", async () => {
    const { get, post, sendAsync } = await setupAsync(
        false,
        "https://app.example.test",
    );
    const response = await post(verifyPath, {
        email,
        otp: await sendAsync(),
    });
    expect(response.headers.get("set-cookie")).toContain("Secure");
    const cookie = readSessionCookie(response);
    expect(cookie.startsWith("__Secure-better-auth.session_token=")).toBe(true);

    const dayMs = 24 * 60 * 60 * 1000;
    const nowMs = Date.now();
    setSystemTime(nowMs + 2 * dayMs);
    onTestFinished(() => setSystemTime());
    const refreshed = await get("/account", cookie);
    expect(refreshed.status).toBe(200);
    expect(refreshed.headers.get("set-cookie")).toContain("HttpOnly");
    setSystemTime(nowMs + 4 * dayMs);
    const redirect = await get("/sign-in", cookie);
    expect(redirect.status).toBe(303);
    expect(redirect.headers.get("set-cookie")).toContain("HttpOnly");
    setSystemTime(nowMs + 12 * dayMs);
    expect((await get("/account", cookie)).status).toBe(303);
});

test("only one simultaneous verification succeeds; a consumed code cannot sign in again", async () => {
    const { post, sendAsync } = await setupAsync();
    const otp = await sendAsync();
    const verify = () => post(verifyPath, { email, otp });
    const responses = await Promise.all([verify(), verify()]);
    expect(responses.map((response) => response.status).sort()).toEqual([
        200, 400,
    ]);
    expect(
        responses.filter((response) => response.headers.has("set-cookie")),
    ).toHaveLength(1);
    expect((await verify()).status).toBe(400);
});

test("resending replaces a code and three wrong guesses exhaust the replacement", async () => {
    const { post, sendAsync } = await setupAsync();
    const oldOtp = await sendAsync();
    // Better Auth orders challenges by createdAt, stored to the millisecond.
    setSystemTime(Date.now() + 1000);
    onTestFinished(() => setSystemTime());
    const otp = await sendAsync();
    const wrongOtp =
        oldOtp === otp ? (otp === "000000" ? "111111" : "000000") : oldOtp;
    for (let i = 0; i < 3; i++) {
        const response = await post(verifyPath, {
            email,
            otp: wrongOtp,
        });
        expect(response.status).toBe(400);

        expect(response.headers.has("set-cookie")).toBe(false);
    }
    expect((await post(verifyPath, { email, otp })).status).toBe(403);
});

test("a code expires after five minutes", async () => {
    const { post, sendAsync } = await setupAsync();
    const otp = await sendAsync();
    setSystemTime(Date.now() + 301_000);
    onTestFinished(() => setSystemTime());
    const expired = await post(verifyPath, { email, otp });
    expect(expired.status).toBe(400);
    expect(expired.headers.has("set-cookie")).toBe(false);
});

test("reject missing or foreign origins before sending, consuming or revoking", async () => {
    const { get, post, sendAsync, messagesAsync } = await setupAsync();
    for (const origin of ["", "https://other.example"]) {
        expect((await post(sendPath, sendBody, "", origin)).status).toBe(403);
    }
    expect(await messagesAsync()).toHaveLength(0);
    const otp = await sendAsync();
    expect(
        (await post(verifyPath, { email, otp }, "", "https://other.example"))
            .status,
    ).toBe(403);
    const cookie = readSessionCookie(await post(verifyPath, { email, otp }));
    expect(
        (await post("/api/auth/revoke-sessions", {}, cookie, "")).status,
    ).toBe(403);
    expect(
        (await post("/api/auth/sign-out", {}, cookie, "https://other.example"))
            .status,
    ).toBe(403);
    expect((await get("/account", cookie)).status).toBe(200);
});

test("sign-in uses the supplied database and email delivery together", async () => {
    const db = await createTestDatabaseServiceAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());
    const recipients: string[] = [];
    const { app, services, mailboxUrl } = await createTestAppAsync({
        db,
        email: {
            async sendAsync({ to }) {
                recipients.push(to);
                return null;
            },
        },
    });

    const response = await app.handle(createCodeRequest(email));
    expect(response.status).toBe(200);
    expect(mailboxUrl).toBeUndefined();
    expect(recipients).toEqual([email]);
    expect(services.db).toBe(db);
    expect(await db.$count(verificationTable)).toBe(1);
});

test("a rejected email shows a safe retry rather than claiming success", async () => {
    const { post, mailboxUrl, messagesAsync } = await setupAsync();
    using log = spyOn(logger, "error").mockImplementation(() => {});
    // The SDK prints failed provider responses outside production.
    using diagnostic = spyOn(console, "error").mockImplementation(() => {});
    const response = await fetch(mailboxUrl + "/__admin/faults", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ preset: "send_500", count: 1 }),
    });
    expect(response.ok).toBe(true);
    const failed = await post(sendPath, sendBody);
    expect(failed.status).toBe(503);
    expect(await failed.text()).toContain("Authentication unavailable");
    expect(failed.headers.has("set-cookie")).toBe(false);
    expect(log.mock.calls).toEqual([["Authentication request failed"]]);
    expect(await messagesAsync()).toHaveLength(0);
    expect((await post(sendPath, sendBody)).status).toBe(200);
    expect(await messagesAsync()).toHaveLength(1);
});

test("a throwing email hook cannot borrow another concurrent request's success", async () => {
    const started = Promise.withResolvers<void>();
    const finish = Promise.withResolvers<void>();
    const { app } = await createTestAppAsync({
        environment: "production",
        email: {
            async sendAsync({ to }) {
                if (to !== email) return null;
                started.resolve();
                await finish.promise;
                throw new Error("private provider payload");
            },
        },
    });
    using log = spyOn(logger, "error").mockImplementation(() => {});

    const first = app.handle(createCodeRequest(email));
    await started.promise;
    const second = await app.handle(createCodeRequest("bob@example.test"));
    finish.resolve();
    const failed = await first;
    expect(second.status).toBe(200);
    expect(failed.status).toBe(503);
    expect(await failed.text()).not.toContain("private provider payload");
    expect(log.mock.calls).toEqual([["Authentication request failed"]]);
});

test("don't claim a failed database delete signed the user out", async () => {
    const { db, get, post, sendAsync } = await setupAsync();
    const cookie = readSessionCookie(
        await post(verifyPath, {
            email,
            otp: await sendAsync(),
        }),
    );
    using log = spyOn(logger, "error").mockImplementation(() => {});
    await db.$client.execute("PRAGMA query_only = ON");
    const failed = await post("/api/auth/sign-out", {}, cookie);
    expect(failed.status).toBe(503);
    expect(failed.headers.has("set-cookie")).toBe(false);
    expect((await get("/account", cookie)).status).toBe(200);
    await db.$client.execute("PRAGMA query_only = OFF");
    expect((await post("/api/auth/sign-out", {}, cookie)).status).toBe(200);
});

test("account lookup failures don't look like anonymous sessions", async () => {
    const { db, get, post, sendAsync } = await setupAsync();
    const cookie = readSessionCookie(
        await post(verifyPath, {
            email,
            otp: await sendAsync(),
        }),
    );
    using log = spyOn(logger, "error").mockImplementation(() => {});
    await db.$client.execute("ALTER TABLE auth_session RENAME TO unavailable");
    for (const path of ["/account", "/sign-in", sessionPath]) {
        const failed = await get(path, cookie);
        expect(failed.status).toBe(503);
        expect(failed.headers.get("cache-control")).toBe("no-store");
        expect(await failed.text()).not.toContain("auth_session");
    }
});

test("a malformed code is not echoed in the response", async () => {
    const { post } = await setupAsync();
    const response = await post(verifyPath, {
        email,
        otp: "private-submission",
    });
    expect(await response.text()).not.toContain("private-submission");
    expect(response.status).toBe(400);
});

test("the HTTP limiter counts send and resend together", async () => {
    const { post, messagesAsync } = await setupAsync(true);
    // Distinct send times, all within the same rate-limit window.
    const nowMs = Date.now();
    onTestFinished(() => setSystemTime());
    for (let i = 0; i < 3; i++) {
        setSystemTime(nowMs + i * 1000);
        expect((await post(sendPath, sendBody)).status).toBe(200);
    }
    const limited = await post(sendPath, sendBody);
    expect(limited.status).toBe(429);

    const messages = await messagesAsync();
    expect(messages).toHaveLength(3);
    const otp = messages.at(-1).text.match(/\b\d{6}\b/)[0];
    const verified = await post(verifyPath, { email, otp });
    expect(verified.status).toBe(200);
});

function createCodeRequest(address: string) {
    return new Request("http://localhost" + sendPath, {
        method: "POST",
        headers: {
            origin: "http://localhost",
            "content-type": "application/json",
        },
        body: JSON.stringify({ email: address, type: "sign-in" }),
    });
}

function readSessionCookie(response: Response) {
    const [cookie] = response.headers.getSetCookie();
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    return cookie.split(";")[0];
}

async function setupAsync(
    isRateLimitEnabled = false,
    origin = "http://localhost",
    trustedOrigins?: string[],
) {
    const { app, services, mailboxUrl } = await createTestAppAsync({
        environment: "production",
        isRateLimitEnabled,
        origin: trustedOrigins?.[0] ?? origin,
        trustedOrigins,
    });
    if (!mailboxUrl) throw new Error("Missing test mailbox");

    function get(path: string, cookie = "") {
        return app.handle(new Request(origin + path, { headers: { cookie } }));
    }
    function post(
        path: string,
        data: Record<string, string>,
        cookie = "",
        from = origin,
    ) {
        const headers = new Headers({
            cookie,
            "content-type": "application/json",
        });
        if (from) headers.set("origin", from);
        return app.handle(
            new Request(origin + path, {
                method: "POST",
                headers,
                body: JSON.stringify(data),
            }),
        );
    }
    async function messagesAsync(to = email) {
        const response = await fetch(mailboxUrl + "/__admin/outbox?to=" + to);
        const { messages } = await response.json();
        return messages;
    }
    async function sendAsync() {
        const response = await post(sendPath, sendBody);
        expect(response.status).toBe(200);
        const messages = await messagesAsync();
        const message = messages.at(-1);
        const otp = message.text.match(/\b\d{6}\b/)[0];
        expect(message.html).toContain(`<strong>${otp}</strong>`);
        return otp;
    }
    async function signInAsync() {
        const response = await post(verifyPath, {
            email,
            otp: await sendAsync(),
        });
        expect(response.status).toBe(200);
        return readSessionCookie(response);
    }
    return {
        get,
        post,
        signInAsync,
        sendAsync,
        messagesAsync,
        mailboxUrl,
        db: services.db,
    };
}
