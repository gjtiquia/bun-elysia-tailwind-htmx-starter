import { eq } from "drizzle-orm";
import type { DatabaseService } from "../../db";
import { counterTable } from "../../db/schema";

const counterId = 1;

export async function readCountAsync(db: DatabaseService): Promise<number> {
    const [row] = await db
        .select({ count: counterTable.count })
        .from(counterTable)
        .where(eq(counterTable.id, counterId));

    return row?.count ?? 0;
}

export async function incrementCountAsync(
    db: DatabaseService,
): Promise<number> {
    const count = await db.transaction(async (tx) => {
        const [row] = await tx
            .select()
            .from(counterTable)
            .where(eq(counterTable.id, counterId));

        if (!row) {
            await tx.insert(counterTable).values({ id: counterId, count: 1 });

            return 1;
        }

        const nextCount = row.count + 1;

        await tx
            .update(counterTable)
            .set({ count: nextCount })
            .where(eq(counterTable.id, counterId));

        return nextCount;
    });

    return count;
}
