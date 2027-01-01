import ts from "typescript";

const order = ["request", "services", "inputs"];

export function hasValidHandlerParameters(
    signature: ts.Signature,
    checker: ts.TypeChecker,
) {
    let previous = -1;
    for (const parameter of signature.getParameters()) {
        const position = order.indexOf(parameter.name);
        if (position <= previous) return false;
        previous = position;

        const declaration = parameter.valueDeclaration;
        if (
            declaration &&
            ts.isParameter(declaration) &&
            (declaration.dotDotDotToken ||
                declaration.questionToken ||
                declaration.initializer)
        )
            return false;

        const type = checker.getTypeOfSymbol(parameter);
        const symbol = type.getSymbol();
        if (parameter.name === "request") {
            const request = checker.resolveName(
                "Request",
                undefined,
                ts.SymbolFlags.Type,
                false,
            );
            if (!request || symbol !== request) return false;
        } else if (parameter.name === "services") {
            if (
                symbol?.name !== "Services" ||
                !symbol.declarations?.some((item) =>
                    item.getSourceFile().fileName.endsWith("/src/router.ts"),
                )
            )
                return false;
        } else if (!isInputsObject(type, checker)) {
            return false;
        }
    }
    return true;
}

function isInputsObject(type: ts.Type, checker: ts.TypeChecker): boolean {
    if (type.isUnionOrIntersection())
        return type.types.every((part) => isInputsObject(part, checker));

    if (!(type.flags & ts.TypeFlags.Object)) return false;
    if (checker.isArrayLikeType(type) || type.getCallSignatures().length)
        return false;
    const name = type.getSymbol()?.name;
    return name !== "Request" && name !== "Services" && name !== "File";
}
