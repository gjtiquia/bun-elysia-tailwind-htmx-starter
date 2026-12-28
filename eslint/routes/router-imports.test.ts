import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("compose the three route trees, not a parallel feature router", async () => {
    const messages = await lintSourceAsync(
        "src/router.ts",
        `
        import pages from "./routes/_router";
        import api from "./routes/api/_router";
        import fragments from "./routes/fragments/_router";
        import account from "./routes/auth/_router";
        import * as page from "./routes/account";
        import {test} from "bun:test";
    `,
    );
    expect(messages.map(({ line }) => line)).toEqual([5, 6, 7]);
    expect(messages[0].message).toContain("page, API and fragment");
});
