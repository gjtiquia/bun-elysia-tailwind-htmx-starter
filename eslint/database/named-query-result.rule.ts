import {
    AST_NODE_TYPES,
    ESLintUtils,
    type TSESLint,
} from "@typescript-eslint/utils";
import { findEnclosingFunction } from "../enclosing-function";

export const namedQueryResult: TSESLint.RuleModule<"direct"> = {
    meta: {
        type: "suggestion",
        schema: [],
        messages: {
            direct: "Await the Drizzle operation in a named variable, then return the value.",
        },
    },
    create(context) {
        const services = ESLintUtils.getParserServices(context);
        const checker = services.program.getTypeChecker();

        return {
            ReturnStatement(node) {
                // A synchronous builder may intentionally return a composable query.
                if (!findEnclosingFunction(node)?.async) return;
                const value = node.argument;
                const call =
                    value?.type === AST_NODE_TYPES.AwaitExpression
                        ? value.argument
                        : value;
                if (call?.type !== AST_NODE_TYPES.CallExpression) return;

                const query = services.esTreeNodeToTSNodeMap.get(call);
                const method = checker
                    .getResolvedSignature(query)
                    ?.getDeclaration();
                const filename = method?.getSourceFile().fileName;
                if (!filename?.includes("/drizzle-orm/")) return;

                const type = checker.getTypeAtLocation(query);
                const awaited = checker.getAwaitedType(type);
                if (!awaited || awaited === type) return;

                context.report({ node, messageId: "direct" });
            },
        };
    },
};
