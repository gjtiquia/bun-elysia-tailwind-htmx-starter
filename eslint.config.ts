import tseslint, { type Config } from "typescript-eslint";
import { floatingPromises } from "./eslint/async/floating-promises.config";
import { asyncNaming } from "./eslint/async/async-naming.config";
import { namedQueryResult } from "./eslint/database/named-query-result.rule";
import { noDirectWrapperReturn } from "./eslint/errors/no-direct-wrapper-return.rule";
import { noDiscardedResult } from "./eslint/errors/no-discarded-result.rule";
import { noErrorResponse } from "./eslint/errors/no-error-response.rule";
import { noNestedResult } from "./eslint/errors/no-nested-result.rule";
import { noRawCatch } from "./eslint/errors/no-raw-catch.config";
import { browserImportsConfig } from "./eslint/imports/browser-imports.config";
import { infrastructureImportsConfig } from "./eslint/imports/infrastructure-imports.config";
import { noAppImports } from "./eslint/imports/no-app-imports.rule";
import { productionImportsConfig } from "./eslint/imports/production-imports.config";
import { environmentDump } from "./eslint/logging/environment-dump.config";

export const starterRules = {
    "no-direct-wrapper-return": noDirectWrapperReturn,
    "no-discarded-result": noDiscardedResult,
    "no-nested-result": noNestedResult,
    "named-query-result": namedQueryResult,
    "no-error-response": noErrorResponse,
    "no-app-imports": noAppImports,
};

const tests = ["**/*.test.*", "**/tests/**"];
const source = [
    "{src,scripts,eslint}/**/*.{ts,tsx,mts,cts}",
    "*.{ts,tsx,mts,cts}",
];

const config: Config = [
    { ignores: ["src/pages/public/**"] },
    {
        files: [...source, "tests/**/*.{ts,tsx,mts,cts}"],
        languageOptions: {
            parser: tseslint.parser,
            parserOptions: {
                project: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
        plugins: {
            "@typescript-eslint": tseslint.plugin,
            starter: { rules: starterRules },
        },
        rules: {
            "@typescript-eslint/no-floating-promises": [
                "error",
                floatingPromises,
            ],
            "starter/no-direct-wrapper-return": "error",
            "starter/no-discarded-result": "error",
            "starter/no-nested-result": "error",
        },
    },
    {
        files: source,
        ignores: [...tests, "src/lib/try-catch/index.ts"],
        rules: {
            "no-restricted-syntax": [
                "error",
                noRawCatch,
                asyncNaming,
                environmentDump,
            ],
        },
    },
    {
        files: ["src/{router,routes/**/*}.{ts,tsx,mts,cts}"],
        ignores: tests,
        rules: { "starter/no-error-response": "error" },
    },
    {
        files: ["src/features/**/service.{ts,mts,cts}"],
        ignores: tests,
        rules: { "starter/named-query-result": "error" },
    },
    {
        files: ["src/lib/**/*.{ts,tsx,mts,cts}"],
        rules: { "starter/no-app-imports": "error" },
    },
    { ...productionImportsConfig, ignores: tests },
    { ...browserImportsConfig, ignores: tests },
    { ...infrastructureImportsConfig, ignores: tests },
];

export default config;
