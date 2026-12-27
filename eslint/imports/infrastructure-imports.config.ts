import type { FlatConfig } from "typescript-eslint";

const infrastructureImports = {
    regex: "^(?:\\.\\./)+(?:features|routes|pages)(?:/|$)",
    message:
        "Keep application policy in the feature or route. Pass infrastructure the values it needs.",
};

export const infrastructureImportsConfig: FlatConfig.Config = {
    files: ["src/{db,storage}/**/*.{ts,tsx,mts,cts}"],
    ignores: ["**/*.test.*", "**/tests/**"],
    rules: {
        "no-restricted-imports": [
            "error",
            { patterns: [infrastructureImports] },
        ],
    },
};
