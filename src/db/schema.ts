import { index, int, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const counterTable = sqliteTable("counter", {
    id: int().primaryKey(),
    count: int().notNull(),
});

export const imagesTable = sqliteTable("images_table", {
    id: int().primaryKey({ autoIncrement: true }),
    filename: text().notNull(),
    originalFilename: text().notNull(),
    createdAt: int({ mode: "timestamp_ms" }).notNull(),
    lastModifiedAt: int({ mode: "timestamp_ms" }).notNull(),
});

// Better Auth tables are mapped to adapter model names in the auth service.
export const userTable = sqliteTable("auth_user", {
    id: text().primaryKey(),
    name: text().notNull(),
    email: text().notNull().unique(),
    emailVerified: int({ mode: "boolean" }).notNull().default(false),
    image: text(),
    createdAt: int({ mode: "timestamp_ms" }).notNull(),
    updatedAt: int({ mode: "timestamp_ms" }).notNull(),
});

export const sessionTable = sqliteTable(
    "auth_session",
    {
        id: text().primaryKey(),
        token: text().notNull().unique(),
        userId: text()
            .notNull()
            .references(() => userTable.id, { onDelete: "cascade" }),
        expiresAt: int({ mode: "timestamp_ms" }).notNull(),
        ipAddress: text(),
        userAgent: text(),
        createdAt: int({ mode: "timestamp_ms" }).notNull(),
        updatedAt: int({ mode: "timestamp_ms" }).notNull(),
    },
    (table) => [index("auth_session_user").on(table.userId)],
);

export const accountTable = sqliteTable(
    "auth_account",
    {
        id: text().primaryKey(),
        userId: text()
            .notNull()
            .references(() => userTable.id, { onDelete: "cascade" }),
        providerId: text().notNull(),
        accountId: text().notNull(),
        accessToken: text(),
        refreshToken: text(),
        idToken: text(),
        accessTokenExpiresAt: int({ mode: "timestamp_ms" }),
        refreshTokenExpiresAt: int({ mode: "timestamp_ms" }),
        scope: text(),
        password: text(),
        createdAt: int({ mode: "timestamp_ms" }).notNull(),
        updatedAt: int({ mode: "timestamp_ms" }).notNull(),
    },
    (table) => [index("auth_account_user").on(table.userId)],
);

export const verificationTable = sqliteTable(
    "auth_verification",
    {
        id: text().primaryKey(),
        identifier: text().notNull(),
        value: text().notNull(),
        expiresAt: int({ mode: "timestamp_ms" }).notNull(),
        createdAt: int({ mode: "timestamp_ms" }).notNull(),
        updatedAt: int({ mode: "timestamp_ms" }).notNull(),
    },
    (table) => [index("auth_verification_identifier").on(table.identifier)],
);
