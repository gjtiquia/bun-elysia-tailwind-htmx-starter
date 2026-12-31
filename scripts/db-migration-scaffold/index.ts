import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tryCatchSync } from "../../src/lib/try-catch";

const [name, ...extra] = process.argv.slice(2);
if (!name || extra.length || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
    console.error(
        "Use one lowercase kebab-case name, e.g. bun run db:migration:scaffold counter-integer",
    );
    process.exit(1);
}

const timestamp = new Date().toISOString().slice(0, 19).replace(/\D/g, "");
const migration = join("migrations", `${timestamp}-${name}`);
const { data: inputs, error: readError } = tryCatchSync(() => ({
    schema: readFileSync("src/db/schema.ts"),
    template: readFileSync(join(import.meta.dir, "template.md"), "utf8"),
}));
if (readError) {
    console.error("Cannot read scaffold inputs", readError);
    process.exit(1);
}

const title = name.charAt(0).toUpperCase() + name.slice(1).replaceAll("-", " ");
const readme = inputs.template.replace("# Migration title", `# ${title}`);

// Only the parent can be shared. Claim the new directory exclusively.
const { error: mkdirError } = tryCatchSync(() => {
    mkdirSync("migrations", { recursive: true });
    mkdirSync(migration);
});
if (mkdirError) {
    if ("code" in mkdirError && mkdirError.code === "EEXIST") {
        console.error(`${migration} already exists. Check it before retrying.`);
    } else {
        console.error(`Cannot create ${migration}`, mkdirError);
    }
    process.exit(1);
}

const { error: writeError } = tryCatchSync(() => {
    writeFileSync(join(migration, "README.md"), readme, { flag: "wx" });
    writeFileSync(join(migration, "00-schema.ts"), inputs.schema, {
        flag: "wx",
    });
});
if (writeError) {
    // Another writer may own a file here. Never delete the directory on failure.
    console.error(
        `Scaffold incomplete. Inspect ${migration} before retrying.`,
        writeError,
    );
    process.exit(1);
}

console.log(`Created ${migration}/README.md and 00-schema.ts`);
console.log(
    "Check the copied schema against the starting database before editing src/db/schema.ts.",
);
