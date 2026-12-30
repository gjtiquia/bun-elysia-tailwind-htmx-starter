import type { FlatConfig } from "typescript-eslint";
import { testImports } from "./production-imports.config";

const infrastructureImports = {
    regex: "^(?:\\.\\./)+(?:features|frontend|routes)(?:/|$)",
    message:
        "Keep application policy in the feature or route. Pass infrastructure the values it needs.",
};

export const infrastructureImportsConfig: FlatConfig.Config = {
    files: ["src/db/**/*.{ts,tsx,mts,cts}"],
    rules: {
        "no-restricted-imports": [
            "error",
            // ESLint replaces the options for this rule rather than merging them.
            { patterns: [...testImports, infrastructureImports] },
        ],
    },
};
