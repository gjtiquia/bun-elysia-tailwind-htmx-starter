import { expect, onTestFinished, test } from "bun:test";
import { join } from "node:path";
import { createTestDirectory } from "../../tests/support/test-directory";
import { openDatabaseAsync } from "./connection";

test("create a database and reopen it with the saved rows", async () => {
    const filename = join(createTestDirectory(), "scores.sqlite");
    const { data: db, error } = await openDatabaseAsync(filename);
    if (error) throw error;
    try {
        await db.$client.execute("CREATE TABLE scores (points INTEGER)");
        await db.$client.execute("INSERT INTO scores VALUES (42)");
    } finally {
        db.$client.close();
    }

    const { data: reopened, error: openError } = await openDatabaseAsync(
        filename,
        {
            create: false,
        },
    );
    if (openError) throw openError;
    onTestFinished(() => reopened.$client.close());

    const rows = await reopened.values("SELECT points FROM scores");
    expect(rows).toEqual([[42]]);
});

test("create: false leaves a missing file alone", async () => {
    const filename = join(createTestDirectory(), "missing.sqlite");
    const { data, error } = await openDatabaseAsync(filename, {
        create: false,
    });

    expect(data).toBeNull();
    expect(error).toBeInstanceOf(Error);
    expect(await Bun.file(filename).exists()).toBe(false);
});
