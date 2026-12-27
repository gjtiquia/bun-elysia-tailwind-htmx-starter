import type { FlatConfig } from "typescript-eslint";

const browserImports = {
    group: [
        "bun",
        "bun:*",
        "node:*",
        "@libsql/*",
        "drizzle-orm",
        "drizzle-orm/**",
        "**/db",
        "**/db/**",
        "**/storage",
        "**/storage/**",
        "**/service",
        "**/service.{ts,tsx,mts,cts}",
    ],
    allowTypeImports: true,
    message:
        "This runs in the browser. Reach server data through a route, or import only the type.",
};

export const browserImportsConfig: FlatConfig.Config = {
    files: ["src/**/scripts/**/*.{ts,tsx,mts,cts}"],
    ignores: ["**/*.test.*", "**/tests/**"],
    rules: {
        "@typescript-eslint/no-restricted-imports": [
            "error",
            { patterns: [browserImports] },
        ],
    },
};
