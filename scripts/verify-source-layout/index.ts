import { readdirSync } from "node:fs";

const sourceDirectories = ["db", "features", "frontend", "lib", "routes"];
const entryFiles = ["index.ts", "router.ts"];
const portablePackages = ["bun-storage", "env", "logger", "try-catch"];

for (const entry of readdirSync("src", { withFileTypes: true })) {
    if (entry.isFile() && entry.name === ".DS_Store") continue;
    if (entry.isFile() && entryFiles.includes(entry.name)) continue;
    if (entry.isDirectory() && sourceDirectories.includes(entry.name)) {
        if (entry.name === "lib") checkPortablePackages();
        continue;
    }

    console.error(
        `src/${entry.name}: Keep the source root stable. Put application code in src/features/<name>/ or its existing subsystem.`,
    );
    process.exitCode = 1;
}

function checkPortablePackages() {
    for (const entry of readdirSync("src/lib", { withFileTypes: true })) {
        if (entry.isFile() && [".DS_Store", "README.md"].includes(entry.name))
            continue;
        if (entry.isDirectory() && portablePackages.includes(entry.name))
            continue;

        console.error(
            `src/lib/${entry.name}: Keep application code with its feature. New portable packages need explicit approval.`,
        );
        process.exitCode = 1;
    }
}
