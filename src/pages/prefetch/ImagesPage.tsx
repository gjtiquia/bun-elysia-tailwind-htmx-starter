import { Html } from "@elysia/html";
import type { Database } from "../../db";
import { Gallery } from "../../features/images/components/Gallery";
import { PrefetchLayout } from "./PrefetchLayout";

export function ImagesPage({ db }: { db: Database }) {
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
