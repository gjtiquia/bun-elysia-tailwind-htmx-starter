import { basename, dirname } from "node:path";
import {
    AST_NODE_TYPES,
    ASTUtils,
    type TSESLint,
    type TSESTree,
} from "@typescript-eslint/utils";

export const routerPrefix: TSESLint.RuleModule<"prefix"> = {
    meta: {
        type: "problem",
        schema: [],
        messages: {
            prefix: 'Use prefix "{{expected}}" for this router. Each child owns only its directory segment.',
        },
    },
    create(context) {
        const directory = dirname(context.filename);
        const expected = /[/\\]src[/\\]routes$/.test(directory)
            ? ""
            : "/" + basename(directory);
        return {
            'NewExpression[callee.name="Elysia"]'(
                node: TSESTree.NewExpression,
            ) {
                const options = node.arguments[0];
                if (options && options.type !== AST_NODE_TYPES.ObjectExpression)
                    return;
                const prefix = options?.properties.find(
                    (property) =>
                        property.type === AST_NODE_TYPES.Property &&
                        ASTUtils.getPropertyName(property) === "prefix",
                );
                if (
                    !prefix &&
                    options?.properties.some(
                        (property) =>
                            property.type === AST_NODE_TYPES.SpreadElement,
                    )
                )
                    return;
                const actual =
                    prefix?.type === AST_NODE_TYPES.Property
                        ? ASTUtils.getStaticValue(prefix.value)?.value
                        : "";
                if (typeof actual === "string" && actual !== expected) {
                    context.report({
                        node: prefix ?? node,
                        messageId: "prefix",
                        data: { expected },
                    });
                }
            },
        };
    },
};
