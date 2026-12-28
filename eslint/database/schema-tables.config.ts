import type { FlatConfig } from "typescript-eslint";

export const schemaTablesConfig: FlatConfig.Config = {
    files: ["src/**/*.{ts,tsx,mts,cts}"],
    rules: {
        "@typescript-eslint/no-restricted-imports": [
            "error",
            {
                patterns: [
                    {
                        regex: "^drizzle-orm/sqlite-core(?:/(?:casing|table))?$",
                        importNames: [
                            "sqliteTable",
                            "sqliteTableCreator",
                            "camelCase",
                            "snakeCase",
                        ],
                        allowTypeImports: true,
                        message:
                            "Declare application SQLite tables in src/db/schema.ts and import the table from there.",
                    },
                ],
            },
        ],
    },
};
