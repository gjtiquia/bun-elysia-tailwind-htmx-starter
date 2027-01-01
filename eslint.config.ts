import tseslint, { type Config } from "typescript-eslint";
import { floatingPromises } from "./eslint/async/floating-promises.config";
import { asyncNaming } from "./eslint/async/async-naming.config";
import { namedQueryResult } from "./eslint/database/named-query-result.rule";
import { schemaTablesConfig } from "./eslint/database/schema-tables.config";
import { noDirectWrapperReturn } from "./eslint/errors/no-direct-wrapper-return.rule";
import { noDiscardedResult } from "./eslint/errors/no-discarded-result.rule";
import { noErrorResponse } from "./eslint/errors/no-error-response.rule";
import { noNestedResult } from "./eslint/errors/no-nested-result.rule";
import { noRawCatch } from "./eslint/errors/no-raw-catch.config";
import {
    browserImportPatterns,
    dynamicBrowserImports,
} from "./eslint/imports/browser-imports.config";
import { infrastructureImportsConfig } from "./eslint/imports/infrastructure-imports.config";
import { noAppImports } from "./eslint/imports/no-app-imports.rule";
import { noServicesImports } from "./eslint/imports/no-services-imports.rule";
import { productionImportsConfig } from "./eslint/imports/production-imports.config";
import { handlerExports } from "./eslint/routes/handler-exports.rule";
import { routeResponses } from "./eslint/routes/route-responses.rule";
import { handlerContext } from "./eslint/routes/handler-context.config";
import { serviceNames } from "./eslint/routes/service-names.config";
import { handlerNames } from "./eslint/routes/handler-names.config";
import { routerImportsConfig } from "./eslint/routes/router-imports.config";
import { routerPrefix } from "./eslint/routes/router-prefix.rule";
import { routeRegistration } from "./eslint/routes/route-registration.rule";
import { environmentDump } from "./eslint/logging/environment-dump.config";

export const starterRules = {
    "no-direct-wrapper-return": noDirectWrapperReturn,
    "no-discarded-result": noDiscardedResult,
    "no-nested-result": noNestedResult,
    "named-query-result": namedQueryResult,
    "no-error-response": noErrorResponse,
    "no-app-imports": noAppImports,
    "no-services-imports": noServicesImports,
    "handler-exports": handlerExports,
    "route-responses": routeResponses,
    "router-prefix": routerPrefix,
    "route-registration": routeRegistration,
};

const restrictedSyntax = [noRawCatch, asyncNaming, environmentDump];
const routeSyntax = [...restrictedSyntax, handlerNames];
const tests = ["**/*.test.*", "**/tests/**"];
const source = [
    "{src,scripts,migrations,eslint}/**/*.{ts,tsx,mts,cts}",
    "*.{ts,tsx,mts,cts}",
];

const config: Config = [
    { ignores: ["src/frontend/public/**"] },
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
            "no-restricted-syntax": ["error", ...restrictedSyntax],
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
        files: ["src/{db,features,frontend}/**/*.{ts,tsx,mts,cts}"],
        rules: { "starter/no-services-imports": "error" },
    },
    {
        files: ["src/lib/**/*.{ts,tsx,mts,cts}"],
        rules: { "starter/no-app-imports": "error" },
    },
    {
        files: ["src/routes/**/*.{ts,tsx,mts,cts}"],
        ignores: tests,
        rules: {
            "no-restricted-syntax": ["error", ...routeSyntax],
            "starter/route-responses": "error",
        },
    },
    {
        files: ["src/router.ts"],
        rules: {
            "no-restricted-syntax": [
                "error",
                ...restrictedSyntax,
                serviceNames,
            ],
        },
    },
    {
        files: ["src/routes/**/*.{ts,tsx,mts,cts}"],
        ignores: [...tests, "src/routes/**/_router.{ts,tsx,mts,cts}"],
        rules: {
            "starter/handler-exports": "error",
            "no-restricted-syntax": ["error", ...routeSyntax, handlerContext],
        },
    },
    {
        files: ["src/routes/**/_router.{ts,tsx,mts,cts}"],
        rules: {
            "starter/router-prefix": "error",
            "starter/route-registration": "error",
        },
    },
    { ...productionImportsConfig, ignores: tests },
    routerImportsConfig,
    { ...schemaTablesConfig, ignores: [...tests, "src/db/schema.ts"] },
    // Browser code already has a stricter restriction on all runtime Drizzle imports.
    {
        files: ["src/**/scripts/**/*.{ts,tsx,mts,cts}"],
        ignores: tests,
        rules: {
            "@typescript-eslint/no-restricted-imports": [
                "error",
                { patterns: browserImportPatterns },
            ],
            "no-restricted-syntax": [
                "error",
                ...restrictedSyntax,
                ...dynamicBrowserImports,
            ],
        },
    },
    { ...infrastructureImportsConfig, ignores: tests },
];

export default config;
