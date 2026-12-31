import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logger } from "../lib/logger";
import { tryCatchAsync, tryCatchSync } from "../lib/try-catch";

export async function validateDatabaseAsync(
    dbFilename: string,
): Promise<Error | null> {
    const { data: dbExists, error: fileError } = await tryCatchAsync(() =>
        Bun.file(dbFilename).exists(),
    );
    if (fileError) return fileError;
    if (!dbExists) {
        return new Error(
            `${dbFilename} does not exist! \nhint: bun run db:push`,
        );
    }

    // On populated columns even --explain can demand confirmation of data loss.
    // Give Kit the schema without rows. Never confirm a drop during startup.
    const { data, error } = await tryCatchAsync(async () => {
        const directory = mkdtempSync(join(tmpdir(), "starter-schema-"));
        try {
            const filename = join(directory, "empty.sqlite");
            const schema = copySchema(dbFilename, filename);
            const result = await Bun.$`bun run db:validate --output json`
                .env({
                    ...process.env,
                    DB_FILE_NAME: filename,
                    // An empty string disables dotenv override; "false" is truthy.
                    DOTENV_CONFIG_OVERRIDE: "",
                })
                .nothrow()
                .quiet();
            return { schema, result };
        } finally {
            const { error } = tryCatchSync(() =>
                rmSync(directory, { recursive: true, force: true }),
            );
            if (error) logger.error("Failed to remove temporary schema", error);
        }
    });
    if (error) return error;
    const { stdout, stderr, exitCode } = data.result;
    if (exitCode !== 0) {
        return new Error(
            `db:validate non-zero exit code ${exitCode}! \nhint: review bun run db:validate \nstdout: \n${stdout} \nstderr: \n${stderr}`,
        );
    }
    const { data: plan, error: parseError } = tryCatchSync(() =>
        JSON.parse(stdout.toString()),
    );
    if (parseError) return parseError;

    if (plan?.dialect === "sqlite" && plan.status === "no_changes") return null;
    const statements: SchemaChange[] = plan?.statements;
    if (
        plan?.dialect === "sqlite" &&
        plan.status === "ok" &&
        Array.isArray(statements) &&
        statements.length > 0 &&
        statements.every((change) => isExpansion(change, data.schema))
    ) {
        logger.warn(
            "Database has additions. Do not push an older schema over them.",
        );
        return null;
    }

    return new Error(
        "db schema is out of sync! \nhint: review bun run db:validate and migrations/README.md before changing data",
    );
}

// Kit plans changes FROM the database TO this release, so drops describe additions in the database.
interface SchemaChange {
    type: string;
    tableName?: string;
    index?: { name: string };
    column?: {
        table: string;
        notNull: boolean;
        default: string | null;
        generated: unknown;
    };
}

function isExpansion(
    statement: SchemaChange,
    schema: ReturnType<typeof copySchema>,
) {
    // A new child can prevent or cascade deletes from an existing parent.
    if (statement?.type === "drop_table") {
        return (
            !!statement.tableName &&
            schema.independentTables.has(statement.tableName)
        );
    }
    if (statement?.type === "drop_index") {
        return (
            !!statement.index && schema.plainIndexes.has(statement.index.name)
        );
    }
    if (statement?.type !== "drop_column") return false;
    const column = statement.column;
    if (
        !column ||
        !schema.expandableTables.has(column.table) ||
        column.generated !== null ||
        typeof column.notNull !== "boolean"
    ) {
        return false;
    }
    if (column.default === null) return !column.notNull;
    if (typeof column.default !== "string") return false;
    if (column.default.toLowerCase() === "null") return !column.notNull;
    // Only simple non-null literals, not DEFAULT NULL or expressions that could return NULL.
    return /^(?:-?\d+(?:\.\d+)?|true|false|'(?:[^']|'')*')$/i.test(
        column.default,
    );
}

function copySchema(source: string, destination: string) {
    // Opening a closed WAL file may need to recreate its sidecars. Never create the database.
    using original = new Database(source, { readwrite: true, create: false });
    original.run("PRAGMA query_only = ON");
    using empty = new Database(destination);
    const catalogSql = `
        SELECT name, type, sql FROM sqlite_schema
        WHERE sql IS NOT NULL AND name NOT GLOB 'sqlite_*'
        ORDER BY type = 'table' DESC, rowid
    `;
    const objects = original
        .query<{ name: string; type: string; sql: string }, []>(catalogSql)
        .all();
    const independentTables = new Set<string>();
    const expandableTables = new Set<string>();

    // Fail closed on triggers and other objects outside this starter's schema.
    for (const { name, type, sql } of objects) {
        if (!/^CREATE (TABLE|VIEW|(?:UNIQUE )?INDEX) /i.test(sql)) {
            throw new Error(`Unsupported schema object: ${name}`);
        }
        using statement = empty.prepare(sql);
        statement.run();
        if (type !== "table") continue;
        if (!/\bCHECK\s*\(/i.test(sql)) expandableTables.add(name);
        const foreignKey = empty
            .query("SELECT 1 FROM pragma_foreign_key_list(?)")
            .get(name);
        if (!foreignKey) independentTables.add(name);
    }

    // Kit can miss short-form generated columns and report a partial index as unconditional.
    const unsupportedSql = `
        SELECT t.name FROM pragma_table_list t JOIN pragma_table_xinfo(t.name) c
        WHERE t.schema = 'main' AND (t.strict OR c.hidden) LIMIT 1
    `;
    if (empty.query(unsupportedSql).get()) {
        throw new Error(
            "Review startup compatibility for STRICT tables or generated columns",
        );
    }
    const indexSql = `
        SELECT i.name FROM sqlite_schema m, pragma_index_list(m.name) i
        WHERE m.type = 'table' AND NOT i.[unique] AND NOT i.partial
          AND NOT EXISTS (SELECT 1 FROM pragma_index_info(i.name) WHERE cid < 0)
    `;
    const indexes = empty.query<{ name: string }, []>(indexSql).all();
    const plainIndexes = new Set(indexes.map((index) => index.name));
    return { independentTables, expandableTables, plainIndexes };
}
