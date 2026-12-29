import ts from "typescript";
import { collectConsumers } from "./collect-consumers";

const config = ts.getParsedCommandLineOfConfigFile(
    "tsconfig.json",
    {},
    {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: reportError,
    },
);
if (!config) process.exit(1);
for (const error of config.errors) reportError(error);

const program = ts.createProgram(config.fileNames, config.options);
const declarations = collectConsumers(program);
const search = process.argv[2] ?? "";
const lines: string[] = [];
for (const { name, file, isUsedLocally, consumersByFile } of declarations) {
    const label = file + "#" + name;
    const productionConsumers = [...consumersByFile].filter(
        ([, consumer]) => consumer.kind !== "test",
    );
    const owner = findFeatureName(file);
    const crossesFeatures = productionConsumers.some(([path]) => {
        const consumer = findFeatureName(path);
        return owner && consumer && owner !== consumer;
    });
    const isSharedWithOneConsumer =
        productionConsumers.length === 1 &&
        /\/(lib|shared)\/|\/model\.ts$/.test(file);

    if (search && !label.includes(search)) continue;
    if (!search && !crossesFeatures && !isSharedWithOneConsumer) continue;

    const note = crossesFeatures ? " [between feature folders]" : "";
    const heading = `${label} (production files: ${productionConsumers.length})${note}`;
    const details = [...consumersByFile]
        .sort()
        .map(
            ([path, { kind, useCount }]) => `    ${kind} ${path} ×${useCount}`,
        );
    if (isUsedLocally) details.unshift("    also used in its own file");
    lines.push([heading, ...details].join("\n"));
}

console.log("Consumers by file. Review ownership, not a move rule.");
console.log(
    lines.sort().join("\n") ||
        "No matches. Try bun run inspect src/ to see all declarations.",
);

function findFeatureName(file: string) {
    return /^src\/features\/([^/]+)\//.exec(file)?.[1];
}

function reportError(error: ts.Diagnostic): never {
    console.error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));
    process.exit(1);
}
