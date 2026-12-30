import {
    AST_NODE_TYPES as Node,
    ASTUtils,
    type TSESLint,
    type TSESTree,
} from "@typescript-eslint/utils";
import { findEnclosingFunction } from "../enclosing-function";
import { isDeclaredHttpHandler } from "./http-methods";
import { classifyRouteFile } from "./route-tree";

type Message = "html" | "document" | "data";

// Check visible response bodies, not what an arbitrary helper might return.
export const routeResponses: TSESLint.RuleModule<Message> = {
    meta: {
        type: "problem",
        schema: [],
        messages: {
            html: "APIs don't render HTML. Put full documents in a GET page and partial HTML in src/routes/fragments/.",
            document:
                "Return just the target markup from a fragment. Render the page or its layout in a GET page instead.",
            data: "Return data from src/routes/api/. Render HTML here or redirect the browser.",
        },
    },
    create(context) {
        const tree = classifyRouteFile(context.filename);

        function checkBody(node: TSESTree.Node | null | undefined) {
            if (!node) return;
            if (
                ASTUtils.isTypeAssertion(node) ||
                node.type === Node.TSSatisfiesExpression
            )
                return checkBody(node.expression);
            if (
                node.type === Node.JSXElement ||
                node.type === Node.JSXFragment
            ) {
                if (tree === "api") context.report({ node, messageId: "html" });
                return;
            }
            if (
                node.type === Node.ObjectExpression ||
                node.type === Node.ArrayExpression
            ) {
                if (
                    tree !== "api" &&
                    isDeclaredHttpHandler(findEnclosingFunction(node))
                )
                    context.report({ node, messageId: "data" });
                return;
            }
            if (
                node.type !== Node.Literal &&
                node.type !== Node.TemplateLiteral
            )
                return;
            const text =
                node.type === Node.TemplateLiteral
                    ? node.quasis[0].value.raw
                    : node.value;
            if (typeof text !== "string") return;
            if (
                tree === "api" &&
                /^\s*<(?:!doctype\b|[a-z][\w-]*[\s/>])/i.test(text)
            )
                context.report({ node, messageId: "html" });
            if (
                tree === "fragments" &&
                /^\s*<(?:!doctype|html|head|body)\b/i.test(text)
            )
                context.report({ node, messageId: "document" });
        }

        function checkHeader(
            node: TSESTree.Node,
            name: unknown,
            value: unknown,
        ) {
            if (
                tree !== "api" ||
                typeof name !== "string" ||
                name.toLowerCase() !== "content-type"
            )
                return;
            if (typeof value === "string" && /^text\/html(?:;|$)/i.test(value))
                context.report({ node, messageId: "html" });
        }

        return {
            ReturnStatement(node) {
                checkBody(node.argument);
            },
            ArrowFunctionExpression(node) {
                checkBody(node.body);
            },
            'NewExpression[callee.name="Response"]'(
                node: TSESTree.NewExpression,
            ) {
                checkBody(node.arguments[0]);
            },
            'NewExpression[callee.name="Response"] Property'(
                node: TSESTree.Property,
            ) {
                checkHeader(
                    node,
                    ASTUtils.getPropertyName(node),
                    ASTUtils.getStaticValue(node.value)?.value,
                );
            },
            'CallExpression[callee.object.name="headers"][callee.property.name="set"]'(
                node: TSESTree.CallExpression,
            ) {
                const [name, value] = node.arguments;
                if (name?.type === Node.Literal && value?.type === Node.Literal)
                    checkHeader(node, name.value, value.value);
            },
            'CallExpression[callee.object.name="Response"][callee.property.name="json"]'(
                node: TSESTree.CallExpression,
            ) {
                if (tree !== "api") context.report({ node, messageId: "data" });
            },
            "JSXOpeningElement[name.name=/^(html|head|body|BaseLayout)$/]"(
                node: TSESTree.JSXOpeningElement,
            ) {
                if (tree === "fragments")
                    context.report({ node, messageId: "document" });
            },
            ImportDeclaration(node) {
                if (tree !== "fragments" || node.importKind === "type") return;
                if (
                    node.specifiers.every(
                        (s) =>
                            s.type === Node.ImportSpecifier &&
                            s.importKind === "type",
                    )
                )
                    return;
                if (
                    /(?:^|\/)(?:frontend|features\/[^/]+)\/layouts\//.test(
                        node.source.value,
                    )
                )
                    context.report({ node, messageId: "document" });
            },
        };
    },
};
