import type { FlatConfig } from "typescript-eslint";

const browserImports = {
    group: [
        "bun",
        "bun:*",
        "!bun:test", // Already blocked in all application code, including type imports.
        "node:*",
        "@libsql/*",
        "drizzle-orm",
        "drizzle-orm/**",
        "**/db",
        "**/db/**",
        "**/bun-storage",
        "**/bun-storage/**",
        "resend",
        "better-auth/adapters/**",
        "**/auth.config",
        "**/auth.config.ts",
        "**/email.config",
        "**/email.config.ts",
        "**/storage.config",
        "**/storage.config.ts",
        "**/service",
        "**/service.{ts,tsx,mts,cts}",
    ],
    allowTypeImports: true,
    message:
        "This runs in the browser. Reach server data through a route, or import only the type.",
};

export const browserImportsConfig: FlatConfig.Config = {
    files: ["src/**/scripts/**/*.{ts,tsx,mts,cts}"],
    rules: {
        "@typescript-eslint/no-restricted-imports": [
            "error",
            {
                patterns: [
                    browserImports,
                    {
                        regex: "^better-auth$",
                        allowTypeImports: true,
                        message:
                            "Import the browser client from better-auth/client, not the server package.",
                    },
                ],
            },
        ],
    },
};
