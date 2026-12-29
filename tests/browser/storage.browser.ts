import { expect, test } from "@playwright/test";

test("downloads use the selected storage and S3 rejects unsigned reads", async ({
    request,
}) => {
    const response = await request.get("/api/test-download", {
        maxRedirects: 0,
    });
    if (process.env.BROWSER_TEST_S3 !== "1") {
        expect(response.status()).toBe(200);
        expect(await response.text()).toBe("download fixture");
        return;
    }

    expect(response.status()).toBe(302);
    const url = new URL(response.headers().location!);
    expect(url.origin).not.toBe(new URL(response.url()).origin);
    const signed = await request.get(url.href);
    expect(signed.status()).toBe(200);
    expect(await signed.text()).toBe("download fixture");

    url.search = "";
    const unsigned = await request.get(url.href);
    expect(unsigned.status()).toBe(403);
});
