import type { FlatConfig } from "typescript-eslint";

const message =
    "Keep test setup in tests. If the application needs this behavior, define it in src and import it from the test.";

// Match relative paths into tests/ or a sibling *.test file, not package subpaths.
export const testImportPath =
    /^\.{1,2}\/(?:.*\/)?(?:tests(?:\/|$)|[^/]+\.test(?:\.[^/]*)?$)/;

export const testImports = [
    { group: ["bun:test"], message },
    { regex: testImportPath.source, message },
];

export const productionImportsConfig: FlatConfig.Config = {
    files: ["{src,scripts}/**/*.{ts,tsx,mts,cts}"],
    rules: {
        "no-restricted-imports": ["error", { patterns: testImports }],
    },
};
