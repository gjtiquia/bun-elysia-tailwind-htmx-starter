import { expect, test } from "@playwright/test";
import { signInAsync } from "./sign-in";

test("navigation and pagination hint the same shell once, then read the count on arrival", async ({
    page,
    request,
}) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Prefetch" }).click();
    await expect(page).toHaveURL("/prefetch/static");
    const examples = page.getByRole("navigation", {
        name: "Prefetch examples",
    });
    const pagination = page.getByRole("navigation", { name: "Pagination" });
    const counter = examples.getByRole("link", { name: "Counter" });
    const next = pagination.getByRole("link", { name: "Next" });
    const hints = page.locator('head link[rel="prefetch"]');
    let fragmentRequestCount = 0;
    page.on("request", (request) => {
        if (request.url().endsWith("/fragments/prefetch/count"))
            fragmentRequestCount++;
    });

    const now = new Date();
    await page.clock.install({ time: now });
    await page.clock.pauseAt(new Date(now.getTime() + 10000));
    await counter.hover();
    await page.mouse.move(0, 0);
    await page.clock.fastForward(1000);
    await expect(hints).toHaveCount(0);

    for (const link of [counter, next]) {
        await expect(link).toHaveAttribute("data-js-prefetch");
        await link.hover();
        await page.clock.fastForward(1000);
        await expect(hints).toHaveCount(1);
        await expect(hints).toHaveAttribute("href", /\/prefetch\/counter$/);
    }
    await page.clock.resume();
    expect(fragmentRequestCount).toBe(0);

    const { count } = await (await request.get("/api/count")).json();
    const increment = await request.post("/fragments/counter/increment");
    expect(increment.ok()).toBe(true);
    await next.click();
    await expect(page.getByRole("status")).toHaveText(String(count + 1));
    expect(fragmentRequestCount).toBe(1);
    await expect(page.locator("main button")).toHaveCount(0);
    await pagination.getByRole("link", { name: "Previous" }).click();
    await expect(page).toHaveURL("/prefetch/static");
});

test("read-only account navigation checks the current session, including Back after logout", async ({
    page,
    request,
    context,
}) => {
    const other = await context.newPage();
    const email = `prefetch-${crypto.randomUUID()}@example.test`;
    await signInAsync(other, request, email);
    await page.goto("/prefetch/static");
    const examples = page.getByRole("navigation", {
        name: "Prefetch examples",
    });
    const account = examples.getByRole("link", { name: "Account" });
    await expect(account).not.toHaveAttribute("data-js-prefetch");
    const response = page.waitForResponse("**/prefetch/account");
    await account.click();
    expect((await response).headers()["cache-control"]).toBe("no-store");
    await expect(page.getByText("Signed in.", { exact: true })).toBeVisible();
    expect(await page.content()).not.toContain(email);
    await expect(page.locator("main button")).toHaveCount(0);
    await examples.getByRole("link", { name: "Static" }).click();
    await other.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(other).toHaveURL("/sign-in");
    await page.goBack();
    await expect(page.getByText("Not signed in.")).toBeVisible();
});

test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("the gallery works through both navigations without opting into prefetch", async ({
        page,
    }) => {
        await page.goto("/prefetch/static");
        const examples = page.getByRole("navigation", {
            name: "Prefetch examples",
        });
        const images = examples.getByRole("link", { name: "Images" });
        await expect(images).not.toHaveAttribute("data-js-prefetch");
        await images.click();
        const gallery = page.getByRole("heading", { name: "Gallery" });
        await expect(gallery).toBeVisible();

        const pagination = page.getByRole("navigation", { name: "Pagination" });
        await pagination.getByRole("link", { name: "Previous" }).click();
        const next = pagination.getByRole("link", { name: "Next" });
        await expect(next).not.toHaveAttribute("data-js-prefetch");
        await next.click();
        await expect(gallery).toBeVisible();
    });
});
