import { Database } from "bun:sqlite";

export const backupName = "2026-01-01T12-00-00.000Z-12345678.sqlite";
export const confirm = { input: "restore\n" };

export function writeScore(path: string, points: number) {
    using db = new Database(path);
    db.exec("CREATE TABLE scores (points INTEGER)");
    db.query("INSERT INTO scores VALUES (?)").run(points);
}

export function readScore(path: string) {
    using db = new Database(path, { readonly: true });
    const score = db
        .query<{ points: number }, []>("SELECT points FROM scores")
        .get();
    return score?.points;
}
