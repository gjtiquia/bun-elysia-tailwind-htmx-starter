import {
    ESLintUtils,
    type TSESLint,
    type TSESTree,
} from "@typescript-eslint/utils";
import { dirname, resolve } from "node:path";
import ts from "typescript";

export const noServicesImports: TSESLint.RuleModule<"services"> = {
    meta: {
        type: "problem",
        schema: [],
        messages: {
            services:
                "Keep Services in routers and HTTP handlers. Pass only the dependencies this code needs.",
        },
    },
    create(context) {
        const parser = ESLintUtils.getParserServices(context);
        const checker = parser.program.getTypeChecker();
        const { configFilePath } = parser.program.getCompilerOptions();
        const root =
            typeof configFilePath === "string"
                ? dirname(configFilePath)
                : context.cwd;
        const router = parser.program.getSourceFile(
            resolve(root, "src/router.ts"),
        );

        // Import path patterns miss inline import types and can flag unrelated router modules.
        function isServices(symbol: ts.Symbol) {
            const target =
                symbol.flags & ts.SymbolFlags.Alias
                    ? checker.getAliasedSymbol(symbol)
                    : symbol;
            return (
                target.name === "Services" &&
                target.declarations?.some(
                    (declaration) => declaration.getSourceFile() === router,
                )
            );
        }

        function check(node: TSESTree.Node) {
            const symbol = parser.getSymbolAtLocation(node);
            if (symbol && isServices(symbol))
                context.report({ node, messageId: "services" });
        }

        return {
            ImportSpecifier: (node) => check(node.local),
            ImportDefaultSpecifier: (node) => check(node.local),
            ExportSpecifier: (node) => check(node.local),
            TSQualifiedName: (node) => check(node.right),
            // TypeScript represents app.Services as a member expression in extends and implements clauses.
            "TSInterfaceHeritage > MemberExpression, TSClassImplements > MemberExpression":
                check,
            TSImportType(node) {
                if (node.qualifier) check(node.qualifier);
            },
            ExportAllDeclaration(node) {
                const source = parser.getSymbolAtLocation(node.source);
                if (
                    source &&
                    checker.getExportsOfModule(source).some(isServices)
                )
                    context.report({ node, messageId: "services" });
            },
        };
    },
};
