import { Html } from "@elysia/html";
import type { Database } from "../db";
import { ImagesPage } from "../pages/ImagesPage";

export function GET(db: Database) {
    return <ImagesPage db={db} />;
}
