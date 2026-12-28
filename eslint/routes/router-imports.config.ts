import type { FlatConfig } from "typescript-eslint";
import { testImports } from "../imports/production-imports.config";

export const routerImportsConfig: FlatConfig.Config = {
    files: ["src/router.ts"],
    rules: {
        "no-restricted-imports": [
            "error",
            {
                patterns: [
                    ...testImports,
                    {
                        regex: "^\\./routes/(?!((api|fragments)/)?_router(\\.ts)?$)",
                        message:
                            "Mount only the page, API and fragment routers here. Register a feature in the matching routes/**/_router.ts.",
                    },
                ],
            },
        ],
    },
};
