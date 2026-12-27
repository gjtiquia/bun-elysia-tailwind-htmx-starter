import { expect, test } from "bun:test";
import { join } from "node:path";
import { createTestDirectory } from "../../tests/support/test-directory";

test("count uses across a barrel without treating forwarding or tests as production consumers", async () => {
    const cwd = createTestDirectory();
    await Bun.write(
        join(cwd, "tsconfig.json"),
        '{"compilerOptions":{"moduleResolution":"bundler","module":"esnext"}}',
    );
    await Bun.write(
        join(cwd, "src/features/a/model.ts"),
        "export const title = 'hello'; console.log(title);",
    );
    await Bun.write(
        join(cwd, "src/lib/index.ts"),
        'export { title as label } from "../features/a/model";',
    );
    await Bun.write(
        join(cwd, "src/features/b/index.ts"),
        'import { label } from "../../lib"; console.log(label, label);',
    );
    await Bun.write(
        join(cwd, "tests/model.test.ts"),
        'import * as model from "../src/features/a/model"; console.log(model["title"]);',
    );

    const entry = join(import.meta.dir, "index.ts");
    await Bun.write(
        join(cwd, "src/lib/keys.ts"),
        "const key = 1; export { key as fileKey };",
    );
    await Bun.write(
        join(cwd, "scripts/list.ts"),
        'import { fileKey } from "../src/lib/keys"; console.log(fileKey);',
    );
    const report = await Bun.$`bun ${entry}`.cwd(cwd).text();
    expect(report).toContain(
        "model.ts#title (production files: 1) [between feature folders]",
    );
    expect(report).toContain("also used in its own file");
    expect(report).toContain("value src/features/b/index.ts ×2");
    expect(report).toContain("test tests/model.test.ts ×1");
    expect(report).toContain("keys.ts#key (production files: 1)");
    expect(report).toContain("value scripts/list.ts ×1");
});
