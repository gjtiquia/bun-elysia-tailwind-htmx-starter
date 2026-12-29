import {
    AST_NODE_TYPES as Node,
    ASTUtils,
    type TSESTree,
} from "@typescript-eslint/utils";

export const httpMethods = [
    "GET",
    "POST",
    "PUT",
    "PATCH",
    "DELETE",
    "HEAD",
    "OPTIONS",
];

export function isDeclaredHttpHandler(
    handler: TSESTree.FunctionLike | undefined,
) {
    if (!handler) return false;
    if (handler.type === Node.FunctionDeclaration)
        return httpMethods.includes(handler.id?.name ?? "");

    let value: TSESTree.Node = handler;
    while (
        ASTUtils.isTypeAssertion(value.parent) ||
        value.parent.type === Node.TSSatisfiesExpression
    )
        value = value.parent;
    const { parent } = value;
    return (
        parent.type === Node.VariableDeclarator &&
        parent.init === value &&
        parent.id.type === Node.Identifier &&
        httpMethods.includes(parent.id.name)
    );
}
