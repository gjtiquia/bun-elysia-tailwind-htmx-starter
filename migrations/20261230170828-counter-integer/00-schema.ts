import { int, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const counterTable = sqliteTable("counter", {
    id: int().primaryKey(),
    count: text().notNull(),
});

export const imagesTable = sqliteTable("images_table", {
    id: int().primaryKey({ autoIncrement: true }),
    filename: text().notNull(),
    originalFilename: text().notNull(),
    createdAt: int({ mode: "timestamp_ms" }).notNull(),
    lastModifiedAt: int({ mode: "timestamp_ms" }).notNull(),
});
