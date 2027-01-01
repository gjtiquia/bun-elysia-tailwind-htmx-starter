import { expect, onTestFinished, test } from "bun:test";
import { createTestDatabaseServiceAsync } from "../../../tests/support/test-database";
import { createTestDirectory } from "../../../tests/support/test-directory";
import { incrementCountAsync, readCountAsync } from "./service";

test("reading the counter never increments it", async () => {
    const db = await createTestDatabaseServiceAsync(createTestDirectory());
    onTestFinished(() => db.$client.close());

    expect(await readCountAsync(db)).toBe(0);
    expect(await incrementCountAsync(db)).toBe(1);
    expect(await readCountAsync(db)).toBe(1);
    expect(await readCountAsync(db)).toBe(1);
    expect(await incrementCountAsync(db)).toBe(2);
});
