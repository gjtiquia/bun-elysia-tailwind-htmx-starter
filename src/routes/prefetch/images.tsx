import { Html } from "@elysia/html";
import type { Database } from "../../db";
import { Gallery } from "../../features/images/components/Gallery";
import { PrefetchLayout } from "../../features/prefetch/layouts/PrefetchLayout";

export async function GET(db: Database) {
    const page = await (<ImagesPage db={db} />);
    return new Response(String(page), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}

function ImagesPage({ db }: { db: Database }) {
    return (
        <PrefetchLayout current="Images" refreshOnRestore>
            <p>
                No prefetch here. The server reads the gallery when you open
                this page so you see recent uploads.
            </p>
            <Gallery db={db} />
        </PrefetchLayout>
    );
}
