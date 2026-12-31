import { relative, sep } from "node:path";
import ts from "typescript";

type Consumer = { kind: "value" | "type" | "test"; useCount: number };
type Declaration = {
    name: string;
    file: string;
    isUsedLocally: boolean;
    consumersByFile: Map<string, Consumer>;
};

export function collectConsumers(program: ts.Program) {
    const checker = program.getTypeChecker();
    const sources = program
        .getSourceFiles()
        .filter((file) => !file.isDeclarationFile);
    const declarations = new Map<ts.Symbol, Declaration>();

    for (const source of sources) {
        const file = toProjectPath(source);
        if (!isSource(file) || isTest(file)) continue;
        const module = checker.getSymbolAtLocation(source);
        if (!module) continue;

        for (const symbol of checker.getExportsOfModule(module)) {
            const target = resolveExportSymbol(symbol);
            const declaration = target.declarations?.[0];
            if (
                declaration?.getSourceFile() !== source ||
                ts.isSourceFile(declaration)
            ) {
                continue;
            }
            declarations.set(target, {
                name: target.name,
                file,
                isUsedLocally: false,
                consumersByFile: new Map(),
            });
        }
    }

    for (const source of sources) {
        const file = toProjectPath(source);
        if (isSource(file) || isTest(file)) {
            visit(source, file, false);
        }
    }

    return [...declarations.values()];

    function visit(node: ts.Node, file: string, isInType: boolean) {
        // Count uses at the consumer, not imports or forwarding through a barrel.
        if (
            ts.isImportDeclaration(node) ||
            ts.isExportDeclaration(node) ||
            ts.isImportEqualsDeclaration(node)
        ) {
            return;
        }
        if (ts.isExportAssignment(node) && ts.isIdentifier(node.expression)) {
            return;
        }

        const isTypeOnly =
            isInType ||
            (ts.isExpressionWithTypeArguments(node)
                ? ts.isPartOfTypeNode(node)
                : ts.isTypeNode(node));
        const isNameReference =
            ts.isIdentifier(node) && !ts.isJsxClosingElement(node.parent);
        const isStringIndex =
            ts.isStringLiteral(node) &&
            ts.isElementAccessExpression(node.parent);
        if (isNameReference || isStringIndex) recordUse(node, file, isTypeOnly);
        ts.forEachChild(node, (child) => visit(child, file, isTypeOnly));
    }

    function recordUse(node: ts.Node, file: string, isTypeOnly: boolean) {
        const symbol = ts.isShorthandPropertyAssignment(node.parent)
            ? checker.getShorthandAssignmentValueSymbol(node.parent)
            : checker.getSymbolAtLocation(node);
        if (!symbol) return;
        const target = declarations.get(resolveExportSymbol(symbol));
        if (!target) return;

        if (target.file === file) {
            const isDeclaration = symbol.declarations?.some(
                (declaration) => declaration === node.parent,
            );
            if (!isDeclaration) target.isUsedLocally = true;
            return;
        }

        const previous = target.consumersByFile.get(file);
        let kind: Consumer["kind"] = "value";
        if (isTest(file)) {
            kind = "test";
        } else if (isTypeOnly && previous?.kind !== "value") {
            kind = "type";
        }

        const useCount = (previous?.useCount ?? 0) + 1;
        target.consumersByFile.set(file, { kind, useCount });
    }

    function resolveExportSymbol(symbol: ts.Symbol) {
        const resolved =
            symbol.flags & ts.SymbolFlags.Alias
                ? checker.getAliasedSymbol(symbol)
                : symbol;
        return checker.getExportSymbolOfSymbol(resolved);
    }
}

function toProjectPath(file: ts.SourceFile) {
    return relative(process.cwd(), file.fileName).split(sep).join("/");
}

function isSource(file: string) {
    return (
        /^(src|scripts|migrations|eslint)\//.test(file) ||
        /^[^/]+\.config\.ts$/.test(file)
    );
}

function isTest(file: string) {
    return /(^|\/)tests\/|\.(test|spec)\.(tsx?|[cm]ts)$/.test(file);
}
