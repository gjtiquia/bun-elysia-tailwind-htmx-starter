import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test.each([
    ["src/routes/auth/_router.ts", "", "/auth"],
    ["src/routes/api/images/_router.ts", '{prefix:"/api/images"}', "/images"],
    ["src/routes/sign-in/_router.ts", '{prefix:"/account"}', "/sign-in"],
])(
    "the child router in %s owns just its segment",
    async (path, options, expected) => {
        const messages = await lintSourceAsync(
            path,
            `new Elysia(${options}); new Elysia({prefix:"${expected}"});`,
        );
        expect(messages).toMatchObject([{ ruleId: "starter/router-prefix" }]);
        expect(messages[0].message).toContain(expected);
    },
);
