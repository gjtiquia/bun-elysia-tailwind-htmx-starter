import { Html } from "@elysia/html";
import type { Database } from "../../db";
import { ImagesPage } from "../../pages/prefetch/ImagesPage";

export async function GET(db: Database) {
    const page = await (<ImagesPage db={db} />);
    return new Response(String(page), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}
