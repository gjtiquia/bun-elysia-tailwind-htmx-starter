import { expect, test } from "@playwright/test";

test("the home page loads its scripts and styles and has working navigation", async ({
    page,
    request,
}) => {
    const errors: Error[] = [];
    page.on("pageerror", (error) => errors.push(error));
    const assets = new Set<string>();
    page.on("response", (response) => {
        if (response.ok()) assets.add(new URL(response.url()).pathname);
    });

    const home = await page.goto("/");
    expect(home?.status()).toBe(200);
    await expect(page.getByRole("main")).toBeVisible();
    for (const name of ["styles.css", "htmx.min.js", "index.js"]) {
        expect(assets).toContain(`/public/${name}`);
    }
    expect(errors).toEqual([]);

    const links = await page.getByRole("navigation").getByRole("link").all();
    for (const link of links) {
        const href = await link.getAttribute("href");
        if (!href) continue;
        const url = new URL(href, page.url());
        if (url.origin !== new URL(page.url()).origin) continue;
        const response = await request.get(url.href, { maxRedirects: 0 });
        expect(response.status(), href).toBeLessThan(400);
    }
});
