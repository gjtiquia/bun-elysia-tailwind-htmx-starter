import type { FlatConfig } from "typescript-eslint";

const message =
    "Keep test setup in tests. If the application needs this behavior, define it in src and import it from the test.";

export const testImports = [
    { group: ["bun:test"], message },
    // Match relative paths into tests/ or a sibling *.test file, not package subpaths.
    {
        regex: String.raw`^\.{1,2}/(?:.*/)?(?:tests(?:/|$)|[^/]+\.test(?:\.[^/]*)?$)`,
        message,
    },
];

export const productionImportsConfig: FlatConfig.Config = {
    files: ["src/**/*.{ts,tsx,mts,cts}"],
    rules: {
        "no-restricted-imports": ["error", { patterns: testImports }],
    },
};
