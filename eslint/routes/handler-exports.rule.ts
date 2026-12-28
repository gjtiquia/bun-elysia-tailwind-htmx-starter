import { ESLintUtils, type TSESLint } from "@typescript-eslint/utils";
import ts from "typescript";
import { httpMethods } from "./http-methods";
import { classifyRouteFile } from "./route-tree";

export const handlerExports: TSESLint.RuleModule<
    "missingHandler" | "pageMethod"
> = {
    meta: {
        type: "problem",
        schema: [],
        messages: {
            missingHandler:
                "Export a named HTTP handler here, or move this helper out of src/routes/.",
            pageMethod:
                "Page handlers only export GET. Move {{method}} to an API or fragment route.",
        },
    },
    create(context) {
        const services = ESLintUtils.getParserServices(context);
        const checker = services.program.getTypeChecker();
        const isPage = classifyRouteFile(context.filename) === "pages";

        return {
            Program(node) {
                const file = services.esTreeNodeToTSNodeMap.get(node);
                const module = checker.getSymbolAtLocation(file);
                let hasHandler = false;
                for (const exported of module
                    ? checker.getExportsOfModule(module)
                    : []) {
                    if (!httpMethods.includes(exported.name)) continue;
                    // Require an explicit runtime export here, not a type or a wildcard barrel.
                    const declaration = exported.declarations?.find(
                        (item) =>
                            item.getSourceFile() === file &&
                            !ts.isTypeOnlyImportOrExportDeclaration(item) &&
                            !(
                                ts.getCombinedModifierFlags(item) &
                                ts.ModifierFlags.Ambient
                            ),
                    );
                    if (!declaration) continue;

                    const type = checker.getTypeOfSymbol(exported);
                    if (!type.getCallSignatures().length) continue;

                    hasHandler = true;
                    if (isPage && exported.name !== "GET") {
                        context.report({
                            node: services.tsNodeToESTreeNodeMap.get(
                                declaration,
                            ),
                            messageId: "pageMethod",
                            data: { method: exported.name },
                        });
                    }
                }
                if (!hasHandler)
                    context.report({ node, messageId: "missingHandler" });
            },
        };
    },
};
