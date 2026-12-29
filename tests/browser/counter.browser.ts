import { expect, test } from "@playwright/test";

test("increments persist and Fetch JSON recovers from network, HTTP and JSON errors", async ({
    page,
}) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Counter" }).click();
    await expect(page).toHaveURL("/counter");
    const countElement = page.locator("#counter-count");
    const initialCount = Number(await countElement.innerText());
    for (const step of [1, 2]) {
        await page.getByRole("button", { name: "Click me" }).click();
        await expect(countElement).toHaveText(String(initialCount + step));
    }

    const fetchButton = page.getByRole("button", { name: "Fetch JSON" });
    await page.route(
        "**/api/count",
        async (route) => {
            await expect(fetchButton).toBeDisabled();
            await expect(page.getByText("Fetching JSON…")).toBeVisible();
            await route.abort();
        },
        { times: 1 },
    );

    const failure = page.getByText("Could not fetch the count.");
    await fetchButton.click();
    await expect(failure).toBeVisible();
    await expect(fetchButton).toBeEnabled();

    for (const response of [
        { status: 503, body: '{"count":0}' },
        { status: 200, body: "invalid JSON" },
    ]) {
        await page.route("**/api/count", (route) => route.fulfill(response), {
            times: 1,
        });
        await fetchButton.click();
        await expect(fetchButton).toBeEnabled();
        await expect(failure).toBeVisible();
    }

    await fetchButton.click();
    await expect(
        page.getByText(JSON.stringify({ count: initialCount + 2 }), {
            exact: true,
        }),
    ).toBeVisible();
    await expect(fetchButton).toBeEnabled();

    await page.reload();
    await expect(countElement).toHaveText(String(initialCount + 2));
});
