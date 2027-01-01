const serverImports = [
    // A relative service.js can resolve to service.ts. Packages can ship their own service.js.
    /^\.{1,2}\/(?:.*\/)?(?:db|bun-storage|resend-email|(?:auth|email|storage)\.config|service)(?:\.(?:[cm]?[jt]s|[jt]sx))?$/i,
    /^\.{1,2}\/(?:.*\/)?(?:db|bun-storage|resend-email)\//i,
    /^node:/i,
    /^bun(?:$|:(?!test$))/i, // Production imports already reject static bun:test, including type imports.
    /^@libsql\//i,
    /^drizzle-orm(?:$|\/)/i,
    /^resend$/i,
    /^better-auth\/adapters\//i,
];

const message =
    "This runs in the browser. Reach server data through a route, or import only the type.";

const betterAuth = /^better-auth$/i;
export const browserImportPatterns = [
    ...serverImports.map((pattern) => ({
        regex: pattern.source,
        allowTypeImports: true,
        message,
    })),
    {
        regex: betterAuth.source,
        allowTypeImports: true,
        message:
            "Import the browser client from better-auth/client, not the server package.",
    },
];

// no-restricted-imports checks declarations, not import() or require().
export const dynamicBrowserImports = [
    ...serverImports,
    betterAuth,
    /^bun:test$/,
].map((pattern) => ({
    selector: `ImportExpression[source.value=${pattern}], CallExpression[callee.name="require"][arguments.0.value=${pattern}]`,
    message,
}));
