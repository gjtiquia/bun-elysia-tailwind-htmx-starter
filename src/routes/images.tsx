import { Html } from "@elysia/html";
import type { DatabaseService } from "../db";
import type { Services } from "../router";
import { ImageUploadForm } from "../features/images/components/ImageUploadForm";
import { Gallery } from "../features/images/components/Gallery";
import { BaseLayout } from "../frontend/layouts/BaseLayout";

export function GET(services: Services) {
    return <ImagesPage db={services.db} />;
}

function ImagesPage({ db }: { db: DatabaseService }) {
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
