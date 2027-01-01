import { readdirSync } from "node:fs";
import { parse, type ParsedPath } from "node:path";

const sourceDirectories = ["db", "features", "frontend", "lib", "routes"];
const entryFiles = ["index.ts", "router.ts"];
const portablePackages = [
    "bun-storage",
    "env",
    "logger",
    "resend-email",
    "try-catch",
];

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

checkTestPlacement();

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

function checkTestPlacement() {
    const files = new Bun.Glob("{src,scripts}/**/*.{ts,tsx,mts,cts}");
    const implementations = new Set<string>();
    const tests: ParsedPath[] = [];

    for (const filename of files.scanSync({ dot: true })) {
        const path = filename.replaceAll("\\", "/");
        const file = parse(path);
        if (file.name.endsWith(".test")) {
            tests.push(file);
        } else if (/[._](test|spec)$/i.test(file.name)) {
            // Bun discovers these too, but our lint and build settings expect .test.
            console.error(
                `${path}: Use the .test suffix, e.g. example.test${file.ext}.`,
            );
            process.exitCode = 1;
        } else if (!file.name.endsWith(".d")) {
            implementations.add(`${file.dir}/${file.name}`);
        }
    }

    for (const { dir, name, base } of tests) {
        const subject = name.slice(0, -".test".length);
        if (dir.includes("/tests/")) continue;

        if (dir.endsWith("/tests")) {
            const parent = dir.slice(0, -"/tests".length);
            if (!implementations.has(`${parent}/${subject}`)) continue;

            console.error(
                `${dir}/${base}: Keep examples in ${parent}/${base} or name this suite for the behavior it covers.`,
            );
            process.exitCode = 1;
            continue;
        }

        if (implementations.has(`${dir}/${subject}`)) continue;
        console.error(
            `${dir}/${base}: Match a sibling implementation's name or move this suite to ${dir}/tests/${base}.`,
        );
        process.exitCode = 1;
    }
}
