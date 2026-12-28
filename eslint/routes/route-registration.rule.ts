import {
    AST_NODE_TYPES,
    ASTUtils,
    ESLintUtils,
    type TSESLint,
    type TSESTree,
} from "@typescript-eslint/utils";
import { httpMethods } from "./http-methods";
import { classifyRouteFile } from "./route-tree";

// Check Elysia methods, literal paths and direct namespace dispatch.
// Don't try to reconstruct runtime routes or infer content types from JSX.
export const routeRegistration: TSESLint.RuleModule<
    "surface" | "method" | "location" | "pageMethod"
> = {
    meta: {
        type: "problem",
        schema: [],
        messages: {
            surface:
                "Register {{path}} under src/routes/{{tree}}/ and let its router own the prefix.",
            method: "Call {{method}} for this route. Give a different action its own handler file.",
            pageMethod:
                "Page routers register only GET. Register {{method}} in an API or fragment router.",
            location:
                "Import {{expected}} here so the handler's path mirrors the URL.",
        },
    },
    create(context) {
        const imports = new Map<string, string>();
        const surface = classifyRouteFile(context.filename);
        const services = ESLintUtils.getParserServices(context);
        const checker = services.program.getTypeChecker();
        return {
            ImportDeclaration(node) {
                for (const specifier of node.specifiers) {
                    if (
                        specifier.type ===
                        AST_NODE_TYPES.ImportNamespaceSpecifier
                    )
                        imports.set(specifier.local.name, node.source.value);
                }
            },
            CallExpression(node) {
                if (node.callee.type !== AST_NODE_TYPES.MemberExpression)
                    return;
                const name = ASTUtils.getPropertyName(node.callee);
                if (!name || name !== name.toLowerCase()) return;

                const method =
                    name === "route"
                        ? readStaticMethod(node.arguments[0])
                        : name.toUpperCase();
                if (!method) return;
                if (
                    !httpMethods.includes(method) &&
                    !["route", "all", "connect"].includes(name)
                )
                    return;
                // Don't interpret client.post() or cache.get() as route registrations.
                if (!isElysiaCall(node)) return;

                const [route, callback] = node.arguments.slice(
                    name === "route" ? 1 : 0,
                );
                if (!route || !callback) return;
                const path = ASTUtils.getStaticValue(route)?.value;
                const tree =
                    typeof path === "string" && path.startsWith("/")
                        ? path.split("/")[1]
                        : undefined;
                if (
                    (tree === "api" || tree === "fragments") &&
                    surface !== tree
                ) {
                    context.report({
                        node: route,
                        messageId: "surface",
                        data: { tree, path },
                    });
                    return;
                }

                if (surface === "pages" && method !== "GET") {
                    context.report({
                        node: node.callee.property,
                        messageId: "pageMethod",
                        data: { method },
                    });
                }

                if (
                    !httpMethods.includes(method) ||
                    typeof path !== "string" ||
                    !path.startsWith("/")
                )
                    return;
                const handler = findDispatchedHandler(callback);
                if (
                    !handler ||
                    handler.object.type !== AST_NODE_TYPES.Identifier
                )
                    return;
                const source = imports.get(handler.object.name);
                if (!source) return;
                if (ASTUtils.getPropertyName(handler) !== method) {
                    context.report({
                        node: handler,
                        messageId: "method",
                        data: { method },
                    });
                }

                const expected =
                    path === "/"
                        ? "./index"
                        : "." +
                          path.replace(/:(\w+)/g, "[$1]").replace(/\/$/, "");
                const file = source.replace(/\.[cm]?tsx?$/, "");
                // A resource handler can serve a subpath too, e.g. [id] and [id]/download.
                if (file === expected || file === expected + "/index") return;
                if (file.endsWith("]") && expected.startsWith(file + "/"))
                    return;
                context.report({
                    node: handler.object,
                    messageId: "location",
                    data: { expected },
                });
            },
        };

        function isElysiaCall(node: TSESTree.CallExpression) {
            const call = services.esTreeNodeToTSNodeMap.get(node);
            const declaration = checker
                .getResolvedSignature(call)
                ?.getDeclaration();
            return /[/\\]elysia[/\\]dist[/\\]/.test(
                declaration?.getSourceFile().fileName ?? "",
            );
        }
    },
};

function readStaticMethod(node: TSESTree.CallExpressionArgument | undefined) {
    const method = node && ASTUtils.getStaticValue(node)?.value;
    return typeof method === "string" ? method.toUpperCase() : undefined;
}

function findDispatchedHandler(callback: TSESTree.Node) {
    let node = callback;
    if (
        node.type === AST_NODE_TYPES.ArrowFunctionExpression ||
        node.type === AST_NODE_TYPES.FunctionExpression
    ) {
        node = node.body;
        if (node.type === AST_NODE_TYPES.BlockStatement) {
            const last = node.body.at(-1);
            if (last?.type !== AST_NODE_TYPES.ReturnStatement || !last.argument)
                return;
            node = last.argument;
        }
    }
    if (node.type === AST_NODE_TYPES.AwaitExpression) node = node.argument;
    if (node.type === AST_NODE_TYPES.CallExpression) node = node.callee;
    if (node.type === AST_NODE_TYPES.MemberExpression) return node;
}
