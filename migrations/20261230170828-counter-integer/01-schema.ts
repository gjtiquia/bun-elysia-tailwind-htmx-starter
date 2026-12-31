import { int, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const counterTable = sqliteTable("counter", {
    // This backfill uses libSQL's bigint mode to preserve every 64-bit ID.
    id: int().primaryKey().$type<bigint>(),
    count: text().notNull(),
    countInteger: int().$type<bigint>(),
});

export const imagesTable = sqliteTable("images_table", {
    id: int().primaryKey({ autoIncrement: true }),
    filename: text().notNull(),
    originalFilename: text().notNull(),
    createdAt: int({ mode: "timestamp_ms" }).notNull(),
    lastModifiedAt: int({ mode: "timestamp_ms" }).notNull(),
});
