import { Html } from "@elysia/html";
import type { Database } from "../db";
import { ImageUploadForm } from "../features/images/components/ImageUploadForm";
import { Gallery } from "../features/images/components/Gallery";
import { BaseLayout } from "../frontend/layouts/BaseLayout";

export function GET(db: Database) {
    return <ImagesPage db={db} />;
}

function ImagesPage({ db }: { db: Database }) {
    return (
        <BaseLayout title="Starter - Images">
            <main class="flex flex-col gap-4 p-4">
                <h1 class="font-bold">Images</h1>
                <ImageUploadForm />
                <Gallery db={db} />
            </main>
        </BaseLayout>
    );
}
