import { expect, test } from "bun:test";
import { lintSourceAsync } from "../lint-source";

test("name services consistently without renaming other types", async () => {
    const messages = await lintSourceAsync(
        "src/router.ts",
        `
        import { Database } from "bun:sqlite";
        interface Other { db: Database }
        export interface Services {
            readonly db: DatabaseService;
            readonly chat: realtime.ChatService;
            readonly auth: Auth;
            readonly storage: Storage;
        }
        `,
    );
    expect(messages.map(({ line }) => line)).toEqual([7, 8]);
    for (const message of messages)
        expect(message.message).toContain("Service suffix");
});
