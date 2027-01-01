import { Html } from "@elysia/html";
import type { DatabaseService } from "../../db";
import type { Services } from "../../router";
import { Gallery } from "../../features/images/components/Gallery";
import { PrefetchLayout } from "../../features/prefetch/layouts/PrefetchLayout";

export async function GET(services: Services) {
    const page = await (<ImagesPage db={services.db} />);
    return new Response(String(page), {
        headers: {
            "content-type": "text/html; charset=utf-8",
            "cache-control": "no-store",
        },
    });
}

function ImagesPage({ db }: { db: DatabaseService }) {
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
