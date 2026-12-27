import { expect, test } from "@playwright/test";

test("increments persist and Fetch JSON recovers from a network error", async ({
    page,
}) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Counter" }).click();
    await expect(page).toHaveURL("/counter");
    const count = page.locator("#counter-count");
    const start = Number(await count.innerText());
    for (const step of [1, 2]) {
        await page.getByRole("button", { name: "Click me" }).click();
        await expect(count).toHaveText(String(start + step));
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

    await fetchButton.click();
    await expect(page.getByText("Could not fetch the count.")).toBeVisible();
    await expect(fetchButton).toBeEnabled();

    await fetchButton.click();
    await expect(
        page.getByText(JSON.stringify({ count: start + 2 }), { exact: true }),
    ).toBeVisible();
    await expect(fetchButton).toBeEnabled();

    await page.reload();
    await expect(count).toHaveText(String(start + 2));
});
