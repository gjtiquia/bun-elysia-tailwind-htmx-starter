import type ts from "typescript";

// Match the starter's declarations, not unrelated functions or responses with data and error fields.
function isAdapterDeclaration(declaration: ts.Declaration) {
    return declaration
        .getSourceFile()
        .fileName.endsWith("/src/lib/try-catch/index.ts");
}

export function isResult(type: ts.Type | undefined) {
    if (!type?.isUnion()) return false;

    // A return type alias can hide Result, but its two branches retain their symbols.
    const branches = new Set<string>();
    for (const part of type.types) {
        const symbol = part.aliasSymbol;
        if (symbol?.declarations?.some(isAdapterDeclaration))
            branches.add(symbol.name);
    }
    return branches.has("Success") && branches.has("Failure");
}

export function wrapsResult(checker: ts.TypeChecker, call: ts.CallExpression) {
    const returnType = checker.getTypeAtLocation(call);
    const result = checker.getAwaitedType(returnType);
    const data = result?.getProperty("data");
    if (!data) return false;

    const dataType = checker.getTypeOfSymbol(data);
    return isResult(checker.getAwaitedType(dataType));
}

export function isCatchWrapper(
    checker: ts.TypeChecker,
    call: ts.CallExpression,
) {
    const declaration = checker.getResolvedSignature(call)?.getDeclaration();
    if (!declaration || !isAdapterDeclaration(declaration)) return false;
    const name = declaration.name?.getText();
    return name === "tryCatchAsync" || name === "tryCatchSync";
}
