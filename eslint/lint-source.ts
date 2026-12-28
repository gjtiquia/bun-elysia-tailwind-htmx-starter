import { ESLint } from "eslint";
import { join, resolve } from "node:path";
import { createTestDirectory } from "../tests/support/test-directory";

// Use real config and types without depending on which example features are installed.
export async function lintSourceAsync(
    filePath: string,
    source: string,
    dependencies: string[] = [],
) {
    const cwd = createTestDirectory();
    const compilerOptions = {
        strict: true,
        target: "ESNext",
        moduleResolution: "bundler",
        paths: {
            "drizzle-orm/*": [resolve("node_modules/drizzle-orm/*")],
            elysia: [resolve("node_modules/elysia")],
        },
    };
    await Bun.write(
        join(cwd, "tsconfig.json"),
        JSON.stringify({ compilerOptions }),
    );
    for (const file of dependencies) {
        await Bun.write(join(cwd, file), Bun.file(file));
    }
    await Bun.write(join(cwd, filePath), source);

    const eslint = new ESLint({
        cwd,
        overrideConfigFile: resolve("eslint.config.ts"),
        overrideConfig: {
            languageOptions: { parserOptions: { tsconfigRootDir: cwd } },
        },
    });
    const [result] = await eslint.lintFiles([filePath]);
    return result.messages;
}
